import { getSignedInUser } from "../../../../lib/auth/server";
import { getDatabase } from "../../../../lib/database";
import { tasks, states } from "../../../../lib/beta.mjs";

async function checklist(request) {
  const account = await getSignedInUser();
  if (account.error) return Response.json({error: "Sign in to sync progress."}, {status: account.status});
  try {
    const sql = getDatabase();
    const user = account.userId;
    let rows;
    if (request.method === "GET") {
      rows = await sql`SELECT tasks FROM projectpilot_checklist WHERE user_id = ${user}`;
    } else {
      const body = await request.json().catch(() => null);
      if (typeof body?.task !== "string" || !Object.hasOwn(tasks, body.task) || !states.includes(body.state)) {
        return Response.json({error:"Invalid checklist update."}, {status:400});
      }
      const change = JSON.stringify({[body.task]: body.state});
      rows = await sql`
        INSERT INTO projectpilot_checklist AS c (user_id, tasks)
        VALUES (${user}, ${change}::jsonb)
        ON CONFLICT (user_id) DO UPDATE SET tasks = c.tasks || excluded.tasks, updated_at = now()
        RETURNING tasks`;
    }
    return Response.json(rows[0]?.tasks || {}, {headers:{"Cache-Control":"private, no-store"}});
  } catch {
    return Response.json({error:"Checklist unavailable. Please retry."}, {status:503});
  }
}

export const GET = checklist;
export const PATCH = checklist;
