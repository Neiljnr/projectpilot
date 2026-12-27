import { connection } from "next/server";
import { getAdminAccess } from "../../../../lib/admin";
import { getDatabase } from "../../../../lib/database";

const headers = {"Cache-Control":"private, no-store"};
async function handle(request) {
  await connection();
  const account = await getAdminAccess();
  if (account.error) return Response.json({error:account.error}, {status:account.status});
  const params = new URL(request.url).searchParams;
  const sql = getDatabase();
  try {
    const id = params.get("id");
    if (id !== null || request.method === "PATCH") {
      if (!/^\d{1,18}$/.test(id)) return new Response(null, {status:400});
      if (request.method === "PATCH") {
        const body = await request.json().catch(() => null);
        if (typeof body?.critical === "boolean") {
          const rows = await sql`UPDATE projectpilot_feedback
            SET details = jsonb_set(details, '{critical}', to_jsonb(${body.critical}::boolean))
            WHERE id=${id} RETURNING id`;
          return new Response(null,{status:rows.length ? 204 : 404});
        }
        if (typeof body?.resolved !== "boolean") return new Response(null, {status:400});
        const rows = await sql`UPDATE projectpilot_feedback SET resolved=${body.resolved} WHERE id=${id} RETURNING id`;
        return new Response(null, {status:rows.length ? 204 : 404});
      }
      const [row] = await sql`SELECT screenshot FROM projectpilot_feedback WHERE id=${id}`;
      if (!row?.screenshot) return new Response(null, {status:404});
      return new Response(Buffer.from(row.screenshot,"base64"), {
        headers:{...headers,"Content-Type":"image/webp","X-Content-Type-Options":"nosniff"}
      });
    }
    const offset = Math.max(0, Math.min(1000000, parseInt(params.get("offset"),10) || 0));
    const [reports, [summary], checks, stats, segments, [usage]] = await Promise.all([
      sql`SELECT id, created_at, details, rating, resolved, screenshot IS NOT NULL AS attached
          FROM projectpilot_feedback ORDER BY id DESC LIMIT 20 OFFSET ${offset}`,
      sql`SELECT count(*)::int AS reports, count(*) FILTER (WHERE NOT resolved)::int AS open,
          round(avg(rating),2) AS rating,
          count(*) FILTER (WHERE NOT resolved AND details->>'critical'='true')::int AS critical FROM projectpilot_feedback`,
      sql`SELECT key AS task, count(*) FILTER (WHERE value='Passed')::int AS passed,
          count(*) FILTER (WHERE value='Failed')::int AS failed
          FROM projectpilot_checklist, jsonb_each_text(tasks) GROUP BY key`,
      sql`SELECT feature, sum(requests)::int AS requests,
          coalesce(sum(requests) FILTER (WHERE status=200),0)::int AS good,
          coalesce(sum(requests) FILTER (WHERE status=429),0)::int AS throttled,
          coalesce(sum(requests) FILTER (WHERE status BETWEEN 400 AND 499),0)::int AS rejected,
          coalesce(sum(requests) FILTER (WHERE status>=500),0)::int AS failures,
          coalesce(sum(requests) FILTER (WHERE status>=400),0)::int AS errors,
          round(sum(total_ms)/sum(requests))::int AS average, max(max_ms) AS slowest,
          array_agg(DISTINCT status) FILTER (WHERE status>=400) AS codes
          FROM projectpilot_request_stats WHERE bucket >= date_trunc('hour',now()) - interval '167 hours'
          GROUP BY feature ORDER BY errors DESC, requests DESC`,
      sql`SELECT coalesce(nullif(details->>'network',''),'Unspecified') AS network,
          coalesce(nullif(details->>'device',''),'Unspecified') AS device,
          count(*)::int AS reports, round(avg(rating),1) AS rating
          FROM projectpilot_feedback GROUP BY 1,2 ORDER BY reports DESC LIMIT 30`,
      sql`SELECT coalesce(sum(estimated_cost_usd),0) AS spend,
          count(*) FILTER (WHERE estimated_cost_usd IS NULL)::int AS unpriced
          FROM projectpilot_activity WHERE event_type='ai_request' AND key_source='platform_key'
          AND created_at >= date_trunc('month',now())`
    ]);
    const budget = Number(process.env.AI_MONTHLY_BUDGET_USD) || null;
    return Response.json({reports,summary,checks,stats,segments,usage,budget}, {headers});
  } catch {
    return Response.json({error:"Beta reports unavailable. Check database migration 0005."}, {status:503});
  }
}
export const GET = handle;
export const PATCH = handle;
