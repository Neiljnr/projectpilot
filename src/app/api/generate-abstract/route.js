import { measure } from "../../../lib/measure";
import { GEMINI_TEXT_MODEL, executeWithKeyRotation } from "../../../lib/gemini";
import { getSignedInUser } from "../../../lib/auth/server";
import { recordAiRequest } from "../../../lib/activity";

export const maxDuration = 120;

async function handlePOST(request) {
  const account = await getSignedInUser();
  if (account.error) return Response.json({ error: account.error }, { status: account.status });

  const clientKey = request.headers.get("x-gemini-api-key");

  try {
    const { project, chapters, consent } = await request.json();
    if (consent !== true) {
      return Response.json({ error: "Confirm that you want your chapters sent to Gemini." }, { status: 400 });
    }
    if (!Array.isArray(chapters) || chapters.length === 0 || chapters.some((chapter) => typeof chapter?.content !== "string")) {
      return Response.json({ error: "Chapter text is required to write an abstract." }, { status: 400 });
    }
    const totalCharacters = chapters.reduce((sum, chapter) => sum + chapter.content.length, 0);
    if (totalCharacters === 0 || totalCharacters > 150000) {
      return Response.json({ error: "Write your chapters first (and keep them under 150,000 characters) before generating the abstract." }, { status: 413 });
    }

    const interaction = await executeWithKeyRotation(
      (gemini) =>
        gemini.interactions.create({
          model: GEMINI_TEXT_MODEL,
          store: false,
          system_instruction: `Write a comprehensive, publication-ready abstract for this student's university final-year project.
- Length: 200 to 350 words, structured as one or two dense, scholarly paragraphs with no headings or citations.
- Cover in logical sequence: (1) Background and problem statement, (2) Aim and research methodology (design, population, sample, tools), (3) findings or implementation outcomes only when they are explicitly reported in the supplied chapters, and (4) conclusions and recommendations supported by those chapters. If results have not been collected or reported yet, do not invent them; state that results are pending or omit them as appropriate.
- Do not add facts, sample sizes, statistical results, quotations, or citations that are not present in the supplied chapters.
- STRICTLY FORBIDDEN: Never write "[PROJECT DETAIL NEEDED]", "[SOURCE NEEDED]", or any bracketed gap markers. The abstract must be 100% complete and ready for the student's final manuscript submission.`,
          input: JSON.stringify({
            project: { title: project?.title, projectType: project?.projectType || "empirical" },
            chapters: chapters.map((chapter) => ({ title: String(chapter.title || ""), content: chapter.content }))
          }),
          generation_config: { temperature: 0.3, max_output_tokens: 1000 }
        }),
      clientKey
    );

    await recordAiRequest({
      userId: account.userId,
      operation: "abstract",
      projectId: project?.id,
      model: interaction.model || GEMINI_TEXT_MODEL,
      usage: interaction.usage,
      keySource: clientKey ? "student_key" : "platform_key"
    });

    const abstract = typeof interaction.output_text === "string" ? interaction.output_text.trim() : "";
    if (!abstract) {
      return Response.json({ error: "Gemini returned an empty abstract. Try again." }, { status: 502 });
    }
    return Response.json({ abstract });
  } catch (error) {
    const status = error.status === 429 ? 429 : 502;
    return Response.json({ error: error.message || "Abstract generation failed." }, { status });
  }
}

export const POST = measure("generate-abstract POST", handlePOST);
