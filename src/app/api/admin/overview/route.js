import { progressRows } from "../../../../lib/progress.mjs";
import { connection } from "next/server";
import { getAdminAccess, isAdminEmail } from "../../../../lib/admin";
import { getDatabase } from "../../../../lib/database";

export async function GET() {
  await connection();
  const account = await getAdminAccess();
  if (account.error) {
    return Response.json({ error: account.error }, { status: account.status });
  }

  try {
    const sql = getDatabase();
    const warnings = [];
    const optionalQuery = async (label, query) => {
      try {
        return await query();
      } catch (error) {
        console.error(`Could not load admin ${label}:`, error);
        warnings.push(label);
        return [];
      }
    };
    const [userRows, projectRows, usageRows, activityRows, trackingRows, pageViewRows, observed] = await Promise.all([
      sql`
        SELECT u.id::text AS "userId", u.name, u.email, u."createdAt" AS "createdAt",
          u."updatedAt"::text AS revision,
          (coalesce(u.banned,false) AND (u."banExpires" IS NULL OR u."banExpires" > now())) AS suspended,
          (coalesce(u.role,'user') <> 'user' OR EXISTS (
            SELECT 1 FROM projectpilot_admins a WHERE a.user_id=u.id::text OR a.email=lower(u.email)
          )) AS protected
        FROM neon_auth."user" u
        ORDER BY u."createdAt" DESC
      `,
      optionalQuery("project data", () => sql`
        SELECT
          p.user_id AS "userId",
          p.project_id AS id,
          p.project->>'title' AS title,
          stats.total_chapters AS "totalChapters",
          stats.chapters_with_content AS "chaptersWithContent",
          stats.highest_chapter AS "highestChapter",
          p.completed_at AS "completedAt",
          p.updated_at AS "updatedAt"
        FROM projectpilot_projects p
        CROSS JOIN LATERAL (
          SELECT
            COUNT(*)::int AS total_chapters,
            (COUNT(*) FILTER (
              WHERE NULLIF(BTRIM(chapter.value->>'content'), '') IS NOT NULL
            ))::int AS chapters_with_content,
            MAX(
              CASE
                WHEN NULLIF(BTRIM(chapter.value->>'content'), '') IS NOT NULL
                  AND chapter.key ~ '^[0-9]+$'
                THEN chapter.key::int
              END
            ) AS highest_chapter
          FROM jsonb_each(
            CASE
              WHEN jsonb_typeof(p.project->'chapters') = 'object'
              THEN p.project->'chapters'
              ELSE '{}'::jsonb
            END
          ) AS chapter(key, value)
        ) AS stats
        ORDER BY p.updated_at DESC
      `),
      optionalQuery("usage data", () => sql`
        SELECT
          user_id AS "userId",
          (COUNT(*) FILTER (WHERE event_type = 'ai_request'))::int AS "aiRequests",
          (COUNT(*) FILTER (
            WHERE event_type = 'ai_request' AND estimated_cost_usd IS NOT NULL
          ))::int AS "pricedRequests",
          (COUNT(*) FILTER (
            WHERE event_type = 'ai_request' AND key_source = 'platform_key'
          ))::int AS "platformRequests",
          (COUNT(*) FILTER (
            WHERE event_type = 'ai_request' AND key_source = 'student_key'
          ))::int AS "studentKeyRequests",
          (COUNT(*) FILTER (
            WHERE event_type = 'ai_request'
              AND key_source = 'platform_key'
              AND estimated_cost_usd IS NOT NULL
          ))::int AS "platformPricedRequests",
          (COUNT(*) FILTER (
            WHERE event_type = 'ai_request'
              AND key_source = 'student_key'
              AND estimated_cost_usd IS NOT NULL
          ))::int AS "studentKeyPricedRequests",
          COALESCE(SUM(input_tokens) FILTER (WHERE event_type = 'ai_request'), 0)::bigint AS "inputTokens",
          COALESCE(SUM(output_tokens) FILTER (WHERE event_type = 'ai_request'), 0)::bigint AS "outputTokens",
          COALESCE(SUM(estimated_cost_usd) FILTER (WHERE event_type = 'ai_request'), 0)::numeric AS "estimatedCostUsd",
          COALESCE(SUM(estimated_cost_usd) FILTER (
            WHERE event_type = 'ai_request' AND key_source = 'platform_key'
          ), 0)::numeric AS "platformCostUsd",
          COALESCE(SUM(estimated_cost_usd) FILTER (
            WHERE event_type = 'ai_request' AND key_source = 'student_key'
          ), 0)::numeric AS "studentKeyCostUsd",
          (COUNT(*) FILTER (
            WHERE event_type = 'ai_request' AND estimated_cost_usd IS NULL
          ))::int AS "unpricedRequests",
          MAX(created_at) FILTER (WHERE event_type='ai_request') AS "lastAiAt",
          MAX(created_at) AS "lastEventAt"
        FROM projectpilot_activity
        GROUP BY user_id
      `),
      optionalQuery("activity data", () => sql`
        SELECT
          a.id,
          u.name,
          u.email,
          a.event_type AS "eventType",
          a.operation,
          p.project->>'title' AS "projectTitle",
          a.chapter_number AS "chapterNumber",
          a.model,
          a.input_tokens AS "inputTokens",
          a.output_tokens AS "outputTokens",
          a.estimated_cost_usd AS "estimatedCostUsd",
          a.key_source AS "keySource",
          a.created_at AS "createdAt"
        FROM projectpilot_activity a
        LEFT JOIN neon_auth."user" u ON u.id::text = a.user_id
        LEFT JOIN projectpilot_projects p
          ON p.user_id = a.user_id AND p.project_id = a.project_id
        ORDER BY a.created_at DESC
        LIMIT 100
      `),
      optionalQuery("activity tracking date", () => sql`SELECT MIN(created_at) AS "trackingStartedAt" FROM projectpilot_activity`),
      optionalQuery("page visit data", () => sql`
        SELECT COUNT(*)::int AS "totalViews",
          COUNT(DISTINCT visitor_hash)::int AS "uniqueVisitors",
          COUNT(*) FILTER (WHERE created_at >= now() - interval '30 days')::int AS "views30Days",
          COUNT(DISTINCT visitor_hash) FILTER (WHERE created_at >= now() - interval '30 days')::int AS "visitors30Days",
          MIN(created_at) AS "trackingStartedAt"
        FROM projectpilot_page_views
      `),
      optionalQuery("feature usage", () => progressRows(sql))
    ]);

    const progressByUser = new Map(observed.map(row => [row.uid, row.progress]));
    const projectsByUser = new Map();
    for (const project of projectRows) {
      const progress = project.totalChapters
        ? Math.round((project.chaptersWithContent / project.totalChapters) * 100)
        : 0;
      const userProjects = projectsByUser.get(project.userId) || [];
      userProjects.push({
        ...project,
        completionPercent: progress,
        stage: project.completedAt
          ? "Completed"
          : project.highestChapter
            ? `Chapter ${project.highestChapter} of ${project.totalChapters}`
            : "Not started"
      });
      projectsByUser.set(project.userId, userProjects);
    }

    const usageByUser = new Map(usageRows.map((row) => [row.userId, row]));
    const users = userRows.map((user) => {
      const usage = usageByUser.get(user.userId) || {};
      const projects = projectsByUser.get(user.userId) || [];
      const aiRequests = Number(usage.aiRequests || 0);
      const pricedRequests = Number(usage.pricedRequests || 0);
      const platformRequests = Number(usage.platformRequests || 0);
      const studentKeyRequests = Number(usage.studentKeyRequests || 0);
      const platformPricedRequests = Number(usage.platformPricedRequests || 0);
      const studentKeyPricedRequests = Number(usage.studentKeyPricedRequests || 0);
      const latestProjectUpdate = projects.reduce(
        (latest, project) => Math.max(latest, Date.parse(project.updatedAt) || 0),
        0
      );
      const latestEvent = Date.parse(usage.lastEventAt) || 0;
      const lastActivityAt = Math.max(latestProjectUpdate, latestEvent);
      return {
        ...user,
        active30: Math.max(latestProjectUpdate,Date.parse(usage.lastAiAt)||0) >= Date.now()-30*86400000,
        progress: progressByUser.get(user.userId),
        protected: user.protected || user.userId === account.userId || isAdminEmail(user.email),
        projects,
        aiRequests,
        pricedRequests,
        platformRequests,
        studentKeyRequests,
        platformPricedRequests,
        studentKeyPricedRequests,
        inputTokens: Number(usage.inputTokens || 0),
        outputTokens: Number(usage.outputTokens || 0),
        estimatedCostUsd: pricedRequests
          ? Number(usage.estimatedCostUsd || 0)
          : aiRequests
            ? null
            : 0,
        platformCostUsd: platformRequests
          ? platformPricedRequests
            ? Number(usage.platformCostUsd || 0)
            : null
          : 0,
        studentKeyCostUsd: studentKeyRequests
          ? studentKeyPricedRequests
            ? Number(usage.studentKeyCostUsd || 0)
            : null
          : 0,
        unpricedRequests: Number(usage.unpricedRequests || 0),
        lastActivityAt: lastActivityAt ? new Date(lastActivityAt).toISOString() : null
      };
    });


    const total = (key) => users.reduce((sum, user) => sum + (Number(user[key]) || 0), 0);
    const totalAiRequests = total("aiRequests");
    const totalPricedRequests = total("pricedRequests");
    const totalPlatformRequests = total("platformRequests");
    const totalStudentKeyRequests = total("studentKeyRequests");
    const totalPlatformPricedRequests = total("platformPricedRequests");
    const totalStudentKeyPricedRequests = total("studentKeyPricedRequests");
    return Response.json(
      {
        asOf:new Date().toISOString(),
        summary: {
          totalUsers: users.length,
          totalPageViews: Number(pageViewRows[0]?.totalViews || 0),
          uniqueVisitors: Number(pageViewRows[0]?.uniqueVisitors || 0),
          pageViews30Days: Number(pageViewRows[0]?.views30Days || 0),
          visitors30Days: Number(pageViewRows[0]?.visitors30Days || 0),
          activeUsers30Days: users.filter(
            user => user.active30
          ).length,
          totalProjects: projectRows.length,
          completedProjects: projectRows.filter((project) => project.completedAt).length,
          aiRequests: totalAiRequests,
          inputTokens: total("inputTokens"),
          outputTokens: total("outputTokens"),
          estimatedCostUsd: totalPricedRequests
            ? total("estimatedCostUsd")
            : totalAiRequests
              ? null
              : 0,
          platformCostUsd: totalPlatformRequests
            ? totalPlatformPricedRequests
              ? total("platformCostUsd")
              : null
            : 0,
          studentKeyCostUsd: totalStudentKeyRequests
            ? totalStudentKeyPricedRequests
              ? total("studentKeyCostUsd")
              : null
            : 0,
          unpricedRequests: total("unpricedRequests")
        },
        users,
        activities: activityRows,
        warnings,
        trackingStartedAt: trackingRows[0]?.trackingStartedAt || null,
        pageTrackingStartedAt: pageViewRows[0]?.trackingStartedAt || null
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    console.error("Could not load the admin activity dashboard:", error);
    const databaseCode = error?.code || error?.cause?.code;
    const databaseMessage = String(error?.message || "").toLowerCase();
    let message = "Could not load registered users. Check that DATABASE_URL is set correctly and the Neon database is reachable.";

    if (databaseCode === "42P01" || databaseMessage.includes('relation "user" does not exist')) {
      message = "The connected database does not contain Neon Auth's user table. Make sure DATABASE_URL points to the same Neon project and branch as NEON_AUTH_BASE_URL, with Managed Auth enabled.";
    } else if (databaseCode === "42703") {
      message = "The Neon Auth user table has an unexpected schema. Check that Managed Auth is enabled on the database branch used by DATABASE_URL.";
    } else if (databaseCode === "28P01" || databaseCode === "28000") {
      message = "The database rejected its credentials. Update DATABASE_URL in the production environment and redeploy.";
    }
    return Response.json(
      { error: message },
      { status: 503, headers: { "Cache-Control": "no-store" } }
    );
  }
}
