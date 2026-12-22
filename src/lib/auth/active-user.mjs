// A signed session cookie may outlive a suspension or a server-side sign-out.
export async function readActiveUser(sql, data) {
  if (!data?.user?.id || !data?.session?.id) return null;
  const [user] = await sql`
    SELECT u.name, u.email
    FROM neon_auth.session s JOIN neon_auth."user" u ON u.id=s."userId"
    WHERE s.id=${data.session.id} AND u.id=${data.user.id}
      AND s."expiresAt" > now()
      AND (u.banned IS NOT TRUE OR u."banExpires" <= now())
  `;
  return user ? {...data.user, ...user} : null;
}

