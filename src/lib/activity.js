import { trace } from "./trace.mjs";
import { getDatabase } from "./database";
import { getAuth } from "./auth/server";

const TEXT_MODEL_PRICING = {
  "gemini-3.5-flash": { input: 0.75, output: 3.75, cached: 0.075 },
  "gemini-3.6-flash": { input: 0.75, output: 3.75, cached: 0.075 },
  "gemini-3.8-flash": { input: 0.75, output: 3.75, cached: 0.075 }
};

export async function recordCurrentAccountActivity(eventType) {
  try {
    const session = await getAuth().getSession();
    if (session.error) {
      console.error("Could not retrieve the account session for activity tracking:", session.error);
      return;
    }
    if (session.data?.user?.id) {
      await recordAccountActivity({ userId: session.data.user.id, eventType });
    }
  } catch (error) {
    console.error("Could not retrieve the account session for activity tracking:", error);
  }
}

function tokenCount(value) {
  const count = Number(value);
  return Number.isFinite(count) && count >= 0 ? Math.floor(count) : null;
}

function pricingForTextModel(model, date) {
  const pricing = TEXT_MODEL_PRICING[model];
  if (!pricing) return null;
  if (date >= "2027-01-01") {
    return { input: 1.5, output: 7.5, cached: 0.15 };
  }
  return pricing;
}

function modalityCounts(modalities) {
  if (!Array.isArray(modalities)) return null;
  return modalities.reduce((counts, entry) => {
    const modality = String(entry?.modality || "").toLowerCase();
    const tokens = tokenCount(entry?.tokens);
    if (!modality || tokens === null) return counts;
    counts[modality] = (counts[modality] || 0) + tokens;
    return counts;
  }, {});
}

export function getUsageTotals(usage) {
  if (!usage || typeof usage !== "object") {
    return { inputTokens: null, outputTokens: null };
  }
  const inputTokens = tokenCount(usage.total_input_tokens);
  const outputTokens = tokenCount(usage.total_output_tokens);
  const thoughtTokens = tokenCount(usage.total_thought_tokens) || 0;
  return {
    inputTokens,
    outputTokens: outputTokens === null ? null : outputTokens + thoughtTokens
  };
}

export function estimateGeminiCost(model, usage, occurredAt = new Date()) {
  const { inputTokens, outputTokens } = getUsageTotals(usage);
  if (inputTokens === null || outputTokens === null) return null;

  const date = occurredAt.toISOString().slice(0, 10);
  const textPricing = pricingForTextModel(model, date);
  if (textPricing) {
    const cachedTokens = Math.min(inputTokens, tokenCount(usage.total_cached_tokens) || 0);
    return Number(
      (
        ((inputTokens - cachedTokens) * textPricing.input +
          cachedTokens * textPricing.cached +
          outputTokens * textPricing.output) /
        1_000_000
      ).toFixed(9)
    );
  }

  if (model === "gemini-nano-banana-2.1") {
    const outputModalities = modalityCounts(usage.output_tokens_by_modality);
    if (!outputModalities) return null;
    if (Object.keys(outputModalities).some((modality) => !["text", "image"].includes(modality))) {
      return null;
    }
    const imageTokens = outputModalities.image || 0;
    const textTokens = outputModalities.text || 0;
    const remainingTextTokens = outputTokens - imageTokens;
    if (remainingTextTokens < 0 || textTokens > remainingTextTokens) return null;
    const outputTextTokens = Math.max(textTokens, remainingTextTokens);
    return Number(
      ((inputTokens * 1.5 + outputTextTokens * 7.5 + imageTokens * 30) / 1_000_000).toFixed(9)
    );
  }

  return null;
}

export async function recordAiRequest({
  userId,
  operation,
  projectId,
  chapterNumber,
  model,
  usage,
  keySource
}) {
  const totals = getUsageTotals(usage);
  const estimatedCost = estimateGeminiCost(model, usage);
  const ctx=trace.getStore();
  if(ctx) ctx.cost += Number(estimatedCost || 0);
  const safeProjectId =
    typeof projectId === "string" && projectId.length > 0 && projectId.length <= 100
      ? projectId
      : null;
  const safeChapterNumber =
    Number.isInteger(chapterNumber) && chapterNumber >= 1 && chapterNumber <= 12
      ? chapterNumber
      : null;
  try {
    const sql = getDatabase();
    await sql`
      INSERT INTO projectpilot_activity (
        user_id, event_type, operation, project_id, chapter_number, model,
        input_tokens, output_tokens, estimated_cost_usd, key_source
      )
      VALUES (
        ${userId}, 'ai_request', ${operation}, ${safeProjectId},
        ${safeChapterNumber}, ${model || null},
        ${totals.inputTokens}, ${totals.outputTokens}, ${estimatedCost}, ${keySource}
      )
    `;
  } catch (error) {
    console.error("Could not record AI usage:", error);
  }
}

export async function recordProjectActivity({ userId, eventType, projectId }) {
  try {
    const sql = getDatabase();
    await sql`
      INSERT INTO projectpilot_activity (user_id, event_type, project_id)
      VALUES (${userId}, ${eventType}, ${projectId})
    `;
  } catch (error) {
    console.error("Could not record project activity:", error);
  }
}

export async function recordAccountActivity({ userId, eventType }) {
  try {
    const sql = getDatabase();
    await sql`
      INSERT INTO projectpilot_activity (user_id, event_type)
      VALUES (${userId}, ${eventType})
    `;
  } catch (error) {
    console.error("Could not record account activity:", error);
  }
}
