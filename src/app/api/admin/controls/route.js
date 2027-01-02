import {getAdminAccess,isAdminEmail} from "../../../../lib/admin";
import {getDatabase} from "../../../../lib/database";
import {connection} from "next/server";

const reply=(body,status=200)=>Response.json(body,{status,headers:{"Cache-Control":"private,no-store"}});
export async function POST(request){
  await connection();
  const admin=await getAdminAccess();
  if(admin.error) return reply({error:admin.error},admin.status);
  if(request.headers.get("origin")!==new URL(request.url).origin || request.headers.get("x-projectpilot")!=="controls") return reply({error:"Use the admin dashboard."},403);
  const body=await request.json().catch(()=>null);
  if(!body) return reply({error:"Invalid settings."},400);
  const sql=getDatabase();
  try {
    if(body.action==="settings"){
      const {capacity,paused,budget,hosting}=body;
      if(!Number.isInteger(capacity)||capacity<1||capacity>10000||typeof paused!=="boolean"||
        ![budget,hosting].every(n=>Number.isFinite(n)&&n>=0&&n<=1000000)||budget>0&&budget<0.01)
        return reply({error:"Check capacity and monthly amounts."},400);
      const [,rows]=await sql.transaction([sql`SELECT id FROM projectpilot_controls WHERE id=1 FOR UPDATE`,sql`UPDATE projectpilot_controls SET capacity=${capacity},paused=${paused},budget=nullif(${budget}::numeric,0),hosting=${hosting}
        WHERE id=1 AND ${capacity} >= (SELECT count(*) FROM projectpilot_members WHERE category='beta' AND (expires IS NULL OR expires>now())) RETURNING id`]);
      if(!rows.length)return reply({error:"Capacity cannot be below occupied seats."},409);
      return reply({saved:true});
    }
    if(body.action!=="member"||!["internal","waiting","student","beta"].includes(body.category)||
        typeof body.id!=="string"||body.id===admin.userId||
        (body.expiry && (!Number.isFinite(Date.parse(body.expiry))||Date.parse(body.expiry)<=Date.now())))return reply({error:"Check the account and expiry date."},400);
    const [target]=await sql`SELECT u.email FROM neon_auth."user" u WHERE u.id::text=${body.id} AND coalesce(u.role,'user')='user'
      AND NOT EXISTS (SELECT FROM projectpilot_admins a WHERE a.user_id=u.id::text OR a.email=lower(u.email))`;
    if(!target||isAdminEmail(target.email))return reply({error:"This account cannot be changed."},403);
    const [row]=await sql`SELECT projectpilot_assign(${body.id},${body.category},${body.category==="beta" && body.expiry || null}) AS result`;
    return row.result===body.category?reply({saved:true}):reply({error:"No available seat or account. Refresh and retry."},409);
  }catch{return reply({error:"Controls unavailable. Check migration 0007 and retry."},503);}
}
export async function GET(request){
  await connection();
  const admin=await getAdminAccess();
  if(admin.error)return reply({error:admin.error},admin.status);
  const sql=getDatabase();
  const days=Number(new URL(request.url).searchParams.get("days"))||30;
  if(![1,7,30,90].includes(days))return reply({error:"Invalid period."},400);
  const from=new Date(Date.now()-days*86400000).toISOString();
  try {
    const [[config],members,events,daily,errors,[usage]]=await Promise.all([
      sql`SELECT * FROM projectpilot_controls WHERE id=1`,
      sql`SELECT u.id::text AS id, coalesce(m.category,case when u."createdAt">=c.started then 'waiting' else 'existing' end) category,m.expires
        FROM neon_auth."user" u CROSS JOIN projectpilot_controls c LEFT JOIN projectpilot_members m ON m.user_id=u.id`,
      sql`SELECT user_id::text AS id,feature,status,count(*)::int AS n,sum(retries)::int AS retries,sum(cost) AS cost,max(created_at) AS latest
        FROM projectpilot_events WHERE created_at>=${from} GROUP BY 1,2,3`,
      sql`SELECT (created_at AT TIME ZONE 'Africa/Lagos')::date::text AS day,sum(estimated_cost_usd) AS cost,count(*)::int AS calls
        FROM projectpilot_activity WHERE event_type='ai_request' AND key_source='platform_key' AND created_at>=${from} GROUP BY 1 ORDER BY 1`,
      sql`SELECT feature,status,sum(requests)::int AS n,max(bucket) AS latest FROM projectpilot_request_stats
        WHERE bucket>=${from} AND status>=400 GROUP BY feature,status ORDER BY n DESC`,
      sql`SELECT coalesce(sum(estimated_cost_usd),0) AS spend,count(*) FILTER(WHERE estimated_cost_usd IS NULL)::int AS unknown
        FROM projectpilot_activity WHERE event_type='ai_request' AND key_source='platform_key' AND created_at>=date_trunc('month',now())`
    ]);
    return reply({config,members,events,daily,errors,usage,from,days,defaultBudget:Number(process.env.AI_MONTHLY_BUDGET_USD)||0});
  }catch{return reply({error:"Operations data unavailable. Verify the reporting database and migration 0007."},503);}
}