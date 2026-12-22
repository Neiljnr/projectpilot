import { createHmac } from "node:crypto";
import sharp from "sharp";
import { getDatabase } from "../../../../lib/database";
import { parseFeedback } from "../../../../lib/beta.mjs";

function fail(error, status = 400) {
  return Response.json({ error }, { status });
}

export async function POST(request) {
  if (request.headers.get("x-projectpilot") !== "feedback") return fail("Invalid submission.", 403);
  if (Number(request.headers.get("content-length")) > 2200000) return fail("Choose a screenshot under 2 MB.", 413);
  const form = await request.formData().catch(() => null);
  const parsed = form && parseFeedback(form);
  if (!parsed) return fail("Select a feature, describe your experience and rate it.");
  const { rating, details } = parsed;
  details.version = process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 8) || process.env.VERCEL_DEPLOYMENT_ID || "local";
  const file = form.get("screenshot");
  try {
    const sql = getDatabase();
    const ip = request.headers.get("x-vercel-forwarded-for") || request.headers.get("x-real-ip") || "local";
    const key = createHmac("sha256", process.env.NEON_AUTH_COOKIE_SECRET)
      .update("feedback/" + ip + "/" + Math.floor(Date.now()/3600000)).digest("hex");
    const [limit] = await sql`SELECT count(*)::int AS n FROM projectpilot_feedback WHERE reporter_hash = ${key}`;
    if (limit.n >= 40) return fail("Too many reports from this network. Try again later.", 429);
    let image = null;
    if (file?.size) {
      if (file.size > 2097152) return fail("Choose a screenshot under 2 MB.", 413);
      try {
        const input = sharp(Buffer.from(await file.arrayBuffer()), { limitInputPixels: 16000000 });
        const meta = await input.metadata();
        if (!["png","jpeg","webp"].includes(meta.format)) return fail("Choose a PNG, JPEG or WebP image.");
        image = (await input.rotate().resize(1400,1400,{fit:"inside", withoutEnlargement:true})
          .webp({quality:82}).toBuffer()).toString("base64");
      } catch {
        return fail("Could not read this screenshot. Try a smaller PNG or JPEG.");
      }
    }
    await sql`INSERT INTO projectpilot_feedback (reporter_hash, rating, details, screenshot)
      VALUES (${key}, ${rating}, ${JSON.stringify(details)}::jsonb, ${image})`;
    return Response.json({saved:true}, {status:201});
  } catch {
    return fail("Could not send your feedback. Please try again.", 503);
  }
}
