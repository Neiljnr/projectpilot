import { connection } from "next/server";
import { getAdminAccess, isAdminEmail } from "../../../../lib/admin";
import { getDatabase } from "../../../../lib/database";
import { manageAccount } from "../../../../lib/manage-account.mjs";

export async function POST(request) {
  await connection();
  const admin = await getAdminAccess();
  if (admin.error) return Response.json({error:admin.error}, {status:admin.status});
  if (request.headers.get("x-projectpilot") !== "manage-account" ||
      request.headers.get("origin") !== new URL(request.url).origin) {
    return Response.json({error:"Open the dashboard on this site to manage accounts."}, {status:403});
  }
  const input = await request.json().catch(() => null);
  try {
    const {status, ...result} = await manageAccount(getDatabase(), admin.userId, input, isAdminEmail);
    return Response.json(result, {status});
  } catch (error) {
    console.error("Account management failed", error.code);
    return Response.json({error:"Could not update the account. Refresh and retry."}, {status:503});
  }
}
