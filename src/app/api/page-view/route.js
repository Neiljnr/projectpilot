import { createHash, randomUUID } from "node:crypto";
import { cookies } from "next/headers";
import { getDatabase } from "../../../lib/database";

const COOKIE_NAME = "projectpilot_visitor";

export async function POST(request) {
  try {
    const jar = await cookies();
    let visitorId = jar.get(COOKIE_NAME)?.value;
    if (!visitorId || !/^[a-f0-9-]{36}$/i.test(visitorId)) visitorId = randomUUID();
    const visitorHash = createHash("sha256").update(visitorId).digest("hex");
    const path = new URL(request.url).searchParams.get("path") || "/";
    const safePath = path.startsWith("/") && path.length <= 200 ? path.split("?")[0] : "/";
    await getDatabase()`INSERT INTO projectpilot_page_views (visitor_hash, page_path) VALUES (${visitorHash}, ${safePath})`;
    const response = Response.json({ tracked: true });
    if (!jar.get(COOKIE_NAME)) {
      response.headers.append("Set-Cookie", `${COOKIE_NAME}=${visitorId}; Path=/; Max-Age=31536000; HttpOnly; SameSite=Lax${process.env.NODE_ENV === "production" ? "; Secure" : ""}`);
    }
    return response;
  } catch (error) {
    console.error("Could not record page visit:", error);
    return Response.json({ error: "Page visit tracking is unavailable." }, { status: 503 });
  }
}
