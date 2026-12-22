import { measure } from "../../../lib/measure";
import { GEMINI_TEXT_MODEL, executeWithKeyRotation } from "../../../lib/gemini";
import { getSignedInUser } from "../../../lib/auth/server";
import { recordAiRequest } from "../../../lib/activity";

export const maxDuration = 60;

function parseJson(text) {
  if (typeof text !== "string") return null;
  const cleaned = text.trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
  try {
    return JSON.parse(cleaned);
  } catch {
    const start = cleaned.indexOf("{");
    const end = cleaned.lastIndexOf("}");
    if (start < 0 || end <= start) return null;
    try { return JSON.parse(cleaned.slice(start, end + 1)); } catch { return null; }
  }
}

async function handlePOST(request) {
  const account = await getSignedInUser();
  if (account.error) return Response.json({ error: account.error }, { status: account.status });

  try {
    const contentLength = Number(request.headers.get("content-length"));
    if (Number.isFinite(contentLength) && contentLength > 12000) {
      return Response.json({ error: "Topic details are too long. Shorten your research interest and try again." }, { status: 413 });
    }
    const body = await request.json();
    if (body?.consent !== true) {
      return Response.json({ error: "Confirm that you want these topic details sent to the AI service." }, { status: 400 });
    }

    const clean = (value, limit) => typeof value === "string" ? value.trim().slice(0, limit) : "";
    const details = {
      degree: clean(body.degree, 160),
      department: clean(body.department, 160),
      institution: clean(body.institution, 200),
      interest: clean(body.interest, 1200)
    };
    if (!details.department || !details.interest || details.interest.length < 8) {
      return Response.json({ error: "Enter your department and a research interest of at least 8 characters." }, { status: 400 });
    }

    const interaction = await executeWithKeyRotation(
      (gemini) => gemini.interactions.create({
        model: GEMINI_TEXT_MODEL,
        store: false,
        system_instruction: `Suggest three draft undergraduate or postgraduate research topics for a student in Nigeria. Use the supplied department, interest, and context. Do not claim a topic is novel, approved, feasible, or supported by verified literature. Do not invent facts, statistics, citations, or institutional requirements. Each suggestion must have a focused title, a problem statement based only on the supplied context or clearly framed as a question to investigate, a research aim, three measurable objectives, three corresponding research questions, and concise feasibility checks the student should confirm. Keep scope realistic for one student and clearly present every suggestion as a starting point for student and supervisor review.`,
        input: JSON.stringify(details),
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: {
            type: "object",
            properties: {
              suggestions: {
                type: "array",
                items: {
                  type: "object",
                  properties: {
                    title: { type: "string" },
                    problemStatement: { type: "string" },
                    aim: { type: "string" },
                    objectives: { type: "array", items: { type: "string" } },
                    researchQuestions: { type: "array", items: { type: "string" } },
                    feasibilityChecks: { type: "array", items: { type: "string" } }
                  },
                  required: ["title", "problemStatement", "aim", "objectives", "researchQuestions", "feasibilityChecks"]
                }
              }
            },
            required: ["suggestions"]
          }
        },
        generation_config: { temperature: 0.35, max_output_tokens: 3500 }
      }),
      request.headers.get("x-gemini-api-key")
    );

    await recordAiRequest({
      userId: account.userId,
      operation: "topic_suggestions",
      model: interaction.model || GEMINI_TEXT_MODEL,
      usage: interaction.usage,
      keySource: request.headers.has("x-gemini-api-key") ? "student_key" : "platform_key"
    });

    const parsed = parseJson(interaction.output_text);
    const text = (value, limit) => typeof value === "string" ? value.trim().slice(0, limit) : "";
    const list = (value, limit, count) => Array.isArray(value)
      ? value.map((entry) => text(entry, limit)).filter(Boolean).slice(0, count)
      : [];
    const suggestions = (Array.isArray(parsed?.suggestions) ? parsed.suggestions : []).slice(0, 3).map((item) => ({
      title: text(item?.title, 240),
      problemStatement: text(item?.problemStatement, 1200),
      aim: text(item?.aim, 500),
      objectives: list(item?.objectives, 300, 5),
      researchQuestions: list(item?.researchQuestions, 300, 5),
      feasibilityChecks: list(item?.feasibilityChecks, 300, 5)
    })).filter((item) => item.title && item.problemStatement && item.aim);

    if (!suggestions.length) {
      return Response.json({ error: "The topic assistant returned an incomplete response. Please try again." }, { status: 502 });
    }
    return Response.json({ suggestions });
  } catch (error) {
    console.error("Could not generate topic suggestions:", error);
    return Response.json({ error: error.message || "Could not suggest topics right now. Try again." }, { status: error.status === 429 ? 429 : 502 });
  }
}

export const POST = measure("generate-topics POST", handlePOST);
