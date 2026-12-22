import { connection } from "next/server";
import { getAdminAccess } from "../../../lib/admin";
import { getKeysStatus } from "../../../lib/gemini";

export async function GET(request) {
  await connection();
  const account = await getAdminAccess();
  if (account.error) {
    return Response.json({ error: account.error }, { status: account.status });
  }
  const clientKey = request.headers.get("x-gemini-api-key");
  const status = getKeysStatus(clientKey);
  return Response.json(status);
}
