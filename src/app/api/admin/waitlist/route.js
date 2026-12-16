import { getAdminAccess } from "../../../../lib/admin";
import { getDatabase } from "../../../../lib/database";

export async function POST(request) {
  const admin = await getAdminAccess();
  if (admin.error) return Response.json({ error: admin.error }, { status: admin.status });
  let body;
  try { body = await request.json(); } catch {
    return Response.json({ error: "The waitlist update is invalid." }, { status: 400 });
  }
  if (typeof body?.userId !== "string" || !body.userId || body.userId.length > 200) {
    return Response.json({ error: "Choose a valid waitlist account." }, { status: 400 });
  }
  try {
    const sql = getDatabase();
    const rows = await sql`
      UPDATE projectpilot_waitlist SET status = 'approved', approved_at = now()
      WHERE user_id = ${body.userId} RETURNING user_id
    `;
    if (!rows.length) return Response.json({ error: "This account is not on the waitlist." }, { status: 404 });
    return Response.json({ approved: true });
  } catch (error) {
    console.error("Could not approve waitlist account:", error);
    return Response.json({ error: "Could not update the waitlist. Apply migration 0004." }, { status: 503 });
  }
}
