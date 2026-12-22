import { measure } from "../../../lib/measure";
import { GEMINI_IMAGE_MODEL, executeWithKeyRotation } from "../../../lib/gemini";
import { getSignedInUser } from "../../../lib/auth/server";
import { recordAiRequest } from "../../../lib/activity";

export const maxDuration = 120;

async function handlePOST(request) {
  const account = await getSignedInUser();
  if (account.error) return Response.json({ error: account.error }, { status: account.status });

  const clientKey = request.headers.get("x-gemini-api-key");

  try {
    const { prompt, consent, projectId, chapterNumber } = await request.json();
    if (consent !== true) {
      return Response.json({ error: "Confirm AI processing before generating an image." }, { status: 400 });
    }
    if (typeof prompt !== "string" || !prompt.trim() || prompt.length > 4000) {
      return Response.json({ error: "A valid visual prompt of up to 4,000 characters is required." }, { status: 400 });
    }

    const interaction = await executeWithKeyRotation(
      (gemini) =>
        gemini.interactions.create({
          model: GEMINI_IMAGE_MODEL,
          store: false,
          input: `Create a clear, academically appropriate project illustration. Do not include invented statistics, labels, or citations. ${prompt}`
        }),
      clientKey
    );

    await recordAiRequest({
      userId: account.userId,
      operation: "image",
      projectId,
      chapterNumber,
      model: interaction.model || GEMINI_IMAGE_MODEL,
      usage: interaction.usage,
      keySource: clientKey ? "student_key" : "platform_key"
    });

    const image = interaction.output_image?.data;
    const mimeType = interaction.output_image?.mime_type || "image/png";
    if (!image || image.length > 20 * 1024 * 1024) {
      return Response.json({ error: "Gemini returned no image or an image larger than the supported limit. Try again." }, { status: 502 });
    }
    return Response.json({ image: `data:${mimeType};base64,${image}` });
  } catch (error) {
    const status = error.status === 429 ? 429 : 502;
    return Response.json(
      { error: error.message || "Gemini image generation failed. Check the API key, image model access, and quota." },
      { status }
    );
  }
}

export const POST = measure("generate-image POST", handlePOST);
