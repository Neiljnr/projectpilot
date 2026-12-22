const operations = new Set(["rename", "suspend", "restore", "revoke", "delete"]);

export async function manageAccount(sql, actorId, input, isAdminEmail) {
  const { userId, email, revision, action, confirmation, projectCount } = input || {};
  const name = typeof input?.name === "string" ? input.name.trim() : "";
  if (!operations.has(action) || typeof userId !== "string" || !userId ||
      typeof email !== "string" || !email.trim() || typeof revision !== "string" || !revision) {
    return { status: 400, error: "Choose an account and a valid action." };
  }
  if (!actorId || userId === actorId || isAdminEmail(email)) {
    return { status: 403, error: "Administrator accounts are protected." };
  }
  if (action === "rename" && (!name || name.length > 100 || /[\r\n]/.test(name))) {
    return { status: 400, error: "Enter a name of 1 to 100 characters." };
  }
  if (action === "delete" && (confirmation !== email || !Number.isSafeInteger(projectCount) || projectCount < 0)) {
    return { status: 400, error: "Confirm the exact account email and saved project count." };
  }

  // Recheck identity, privileges and account version in the same statement as the mutation.
  const [result] = await sql`
    WITH target AS MATERIALIZED (
      SELECT u.id FROM neon_auth."user" u
      WHERE u.id::text = ${userId} AND u.id::text <> ${actorId}
        AND u.email = ${email} AND u."updatedAt"::text = ${revision}
        AND coalesce(u.role, 'user') = 'user'
        AND NOT EXISTS (
          SELECT 1 FROM projectpilot_admins a
          WHERE a.user_id = u.id::text OR a.email = lower(u.email)
        )
      FOR UPDATE
    ), changed AS (
      UPDATE neon_auth."user" u SET
        name = CASE WHEN ${action} = 'rename' THEN ${name} ELSE u.name END,
        banned = CASE WHEN ${action} = 'rename' THEN u.banned ELSE ${action === "suspend"} END,
        "banExpires" = CASE WHEN ${action} = 'rename' THEN u."banExpires" ELSE NULL END,
        "banReason" = CASE WHEN ${action} = 'rename' THEN u."banReason"
          WHEN ${action} = 'suspend' THEN 'Access suspended by ProjectPilot' ELSE NULL END,
        "updatedAt" = clock_timestamp()
      FROM target t WHERE u.id = t.id AND ${action} IN ('rename','suspend','restore')
      RETURNING u.id
    ), revoked AS (
      DELETE FROM neon_auth.session s USING target t
      WHERE s."userId" = t.id AND ${action} IN ('revoke','suspend')
    ), removed AS (
      DELETE FROM neon_auth."user" u USING target t
      WHERE u.id = t.id AND ${action} = 'delete'
        AND (SELECT count(*) FROM projectpilot_projects WHERE user_id=t.id::text) =
          ${action === "delete" ? projectCount : -1}::bigint
      RETURNING u.id
    ), drafts AS (
      DELETE FROM projectpilot_projects p USING removed r WHERE p.user_id = r.id::text
    ), progress AS (
      DELETE FROM projectpilot_checklist c USING removed r WHERE c.user_id = r.id::text
    ), activity AS (
      DELETE FROM projectpilot_activity a USING removed r WHERE a.user_id = r.id::text
    )
    SELECT id FROM changed UNION ALL SELECT id FROM removed
    UNION ALL SELECT id FROM target WHERE ${action} = 'revoke'
  `;
  if (!result) return { status: 409, error: "Account protected, missing or changed. Refresh the dashboard and try again." };
  return { status: 200, saved: true };
}
