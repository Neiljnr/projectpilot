import { tasks } from "./beta.mjs";

// Only server observations and saved project evidence count. Ignore legacy self-ratings.
export const progressSQL = `
WITH observed AS (
  SELECT id::text AS uid, 'register' AS task FROM neon_auth."user"
    WHERE ($1::text IS NULL OR id::text=$1)
  UNION ALL
  SELECT user_id, CASE WHEN event_type='account_signed_in' THEN 'login'
    WHEN event_type='project_created' THEN 'create'
    WHEN operation='topic_suggestions' THEN 'topic'
    WHEN operation='outline' THEN 'outline'
    WHEN operation='chapter' THEN 'writing' END
    FROM projectpilot_activity WHERE ($1::text IS NULL OR user_id=$1)
  UNION ALL
  SELECT user_id, key FROM projectpilot_checklist, jsonb_each_text(tasks)
    WHERE value='observed' AND ($1::text IS NULL OR user_id=$1)
  UNION ALL
  SELECT user_id, k FROM projectpilot_projects CROSS JOIN LATERAL unnest(ARRAY[
    'create',
    CASE WHEN jsonb_path_exists(project, '$.chapters.* ? (@.aiDraftSaved == true)') THEN 'retained' END,
    CASE WHEN length(trim(project #>> '{projectContext,guideline}'))>0 THEN 'guideline' END,
    CASE WHEN project #>> '{projectContext,sources,0,content}' <> '' THEN 'sources' END,
    CASE WHEN project #>> '{topicPlan,title}' <> '' THEN 'selected' END,
    CASE WHEN completed_at IS NOT NULL THEN 'complete' END,
    ${[1,2,3,4,5].map(n=>`CASE WHEN length(trim(project #>> '{chapters,${n},content}'))>0 THEN 'chapter${n}' END`).join(",")}
  ]) AS k WHERE ($1::text IS NULL OR user_id=$1)
)
SELECT uid, jsonb_object_agg(task,true) AS progress FROM observed
WHERE task IS NOT NULL GROUP BY uid`;

export async function progressRows(sql, userId = null) {
  return sql.query(progressSQL, [userId]);
}

export function totals(rows) {
  return Object.keys(tasks).map(task => ({
    task, used: rows.filter(row => row.progress[task] === true).length
  }));
}
