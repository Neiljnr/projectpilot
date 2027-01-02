import { trace } from "./trace.mjs";
import { after } from "next/server";
import { getDatabase } from "./database";

// Never log request bodies, URLs, account IDs or provider error messages here.
export function measure(feature, handler) {
  return async function measured(request) {
    const start = performance.now();
    const ctx = {feature, calls:0, cost:0};
    let status = 500;
    try {
      const response = await trace.run(ctx,handler,request);
      status = response.status;
      return response;
    } finally {
      const ms = Math.round(performance.now() - start);
      recordMetric(feature,status,ms);
      if (ctx.userId) after(async () => {
        try {
          await getDatabase()`INSERT INTO projectpilot_events(user_id,feature,status,retries,cost)
            SELECT id,${feature},${status},${Math.max(0,ctx.calls-1)},${ctx.cost}
            FROM neon_auth."user" WHERE id::text=${ctx.userId}`;
        } catch {console.warn("Account event unavailable",feature);}
      });
    }
  };
}

export function recordMetric(feature,status,ms) {
  after(async () => {
    try {
      await getDatabase()`
        INSERT INTO projectpilot_request_stats AS stats
          (bucket, feature, status, requests, total_ms, max_ms)
        VALUES (date_trunc('hour', now()), ${feature}, ${status}, 1, ${ms}, ${ms})
        ON CONFLICT (bucket, feature, status) DO UPDATE SET
          requests = stats.requests + 1,
          total_ms = stats.total_ms + excluded.total_ms,
          max_ms = greatest(stats.max_ms, excluded.max_ms)
      `;
    } catch {
      console.warn("Request statistics unavailable", feature);
    }
  });
}

export function observeFeature(user, task) {
  if (!user || !["guideline","sources","word","pdf"].includes(task)) return;
  after(async () => {
    try {
      const data = JSON.stringify({[task]:"observed"});
      await getDatabase()`
        INSERT INTO projectpilot_checklist AS c (user_id,tasks)
        VALUES (${user},${data}::jsonb)
        ON CONFLICT (user_id) DO UPDATE SET tasks=c.tasks || excluded.tasks, updated_at=now()
        WHERE NOT c.tasks @> excluded.tasks`;
    } catch { console.warn("Feature tracking unavailable", task); }
  });
}
