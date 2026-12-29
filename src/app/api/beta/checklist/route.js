import { getSignedInUser } from "../../../../lib/auth/server";
import { getDatabase } from "../../../../lib/database";
import { progressRows } from "../../../../lib/progress.mjs";

export async function GET() {
  const account = await getSignedInUser();
  if (account.error) return Response.json({error: "Sign in to see progress."}, {status: account.status});
  try {
    const [row] = await progressRows(getDatabase(), account.userId);
    return Response.json(row?.progress || {}, {headers:{"Cache-Control":"private, no-store"}});
  } catch {
    return Response.json({error:"Progress unavailable. Please retry."}, {status:503});
  }
}
