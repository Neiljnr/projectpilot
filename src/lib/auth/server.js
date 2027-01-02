import { trace } from "../trace.mjs";
import { isAdminEmailAuthorized } from "../admin";
import { createNeonAuth } from "@neondatabase/auth/next/server";
import { connection } from "next/server";
import { unstable_rethrow } from "next/navigation";
import { getDatabase } from "../database";

import { readActiveUser } from "./active-user.mjs";

export function activeUser(data) {
  return data?.user ? readActiveUser(getDatabase(), data) : null;
}

let authInstance;

export function getAuth() {
  const baseUrl = process.env.NEON_AUTH_BASE_URL;
  const cookieSecret = process.env.NEON_AUTH_COOKIE_SECRET;

  if (!baseUrl || !cookieSecret) {
    throw new Error("Set NEON_AUTH_BASE_URL and NEON_AUTH_COOKIE_SECRET to enable accounts.");
  }

  if (!authInstance) {
    authInstance = createNeonAuth({
      baseUrl,
      cookies: { secret: cookieSecret }
    });
  }

  return authInstance;
}

export async function getSignedInUser() {
  try {
    await connection();
    const { data, error } = await getAuth().getSession();
    if (error) {
      console.error("Could not verify account session:", error);
      return { error: "Could not verify your account session.", status: 503 };
    }
    if (!(await activeUser(data))) {
      return { error: "Sign in to use AI generation.", status: 401 };
    }
    const ctx=trace.getStore();
    if(ctx) ctx.userId=data.user.id;
    if(ctx?.feature.startsWith("generate-")) {
      const [policy]=await getDatabase()`
        SELECT coalesce(m.category,case when u."createdAt">=c.started then 'waiting' else 'existing' end) AS category,
          m.expires <= now() AS expired, c.budget,
          (SELECT coalesce(sum(estimated_cost_usd),0) FROM projectpilot_activity
           WHERE key_source='platform_key' AND created_at>=date_trunc('month',now())) AS spend
        FROM projectpilot_controls c JOIN neon_auth."user" u ON u.id::text=${data.user.id}
        LEFT JOIN projectpilot_members m ON m.user_id=u.id WHERE c.id=1`;
      if (!policy) return {status:503,error:"Unable to check beta access."};
      if((policy.category==="waiting" || policy.expired) && !await isAdminEmailAuthorized(data.user.email))
        return {status:403,error:"Your AI access is pending or expired. Contact support on 08095159779. You can still open saved projects."};
      const limit=Number(policy.budget || process.env.AI_MONTHLY_BUDGET_USD);
      if(limit>0 && Number(policy.spend)>=limit)
        return {status:429,error:"Monthly AI allowance reached. Saved projects remain available."};
    }
    return { userId: data.user.id };
  } catch (error) {
    unstable_rethrow(error);
    console.error("Could not initialize account session verification:", error);
    return { error: "Could not verify your account session.", status: 503 };
  }
}
