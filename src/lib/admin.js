import { unstable_rethrow } from "next/navigation";
import { getDatabase } from "./database";

export function hasAdminConfiguration() {
  return Boolean(
    (process.env.ADMIN_EMAILS || "").trim() ||
      (process.env.DATABASE_URL || "").trim()
  );
}

export function isAdminEmail(email) {
  if (typeof email !== "string" || !email.trim()) return false;
  const normalizedEmail = email.trim().toLowerCase();
  const adminEmails = (process.env.ADMIN_EMAILS || "")
    .split(/[,;\n\r]+/)
    .map((adminEmail) => adminEmail.trim().toLowerCase())
    .filter(Boolean);
  return adminEmails.includes(normalizedEmail);
}

export async function isAdminEmailAuthorized(email) {
  if (isAdminEmail(email)) return true;
  if (typeof email !== "string" || !email.trim() || !process.env.DATABASE_URL) return false;

  const normalizedEmail = email.trim().toLowerCase();
  const sql = getDatabase();
  const admins = await sql`
    SELECT 1
    FROM projectpilot_admins
    WHERE email = ${normalizedEmail}
    LIMIT 1
  `;
  return admins.length > 0;
}

export async function isAdminUser(user) {
  if (!user?.id) return false;
  if (isAdminEmail(user.email)) return true;
  if (!process.env.DATABASE_URL) return false;

  const sql = getDatabase();
  const admins = await sql`
    SELECT 1
    FROM projectpilot_admins
    WHERE user_id = ${user.id}
    LIMIT 1
  `;
  return admins.length > 0;
}

export async function getAdminAccess() {
  if (!hasAdminConfiguration()) {
    return { error: "The admin dashboard is not configured.", status: 503 };
  }

  try {
    const { getAuth, activeUser } = await import("./auth/server");
    const { data, error } = await getAuth().getSession();
    if (error) {
      console.error("Could not verify the admin session:", error);
      return { error: "Could not verify your account session.", status: 503 };
    }

    const user = await activeUser(data);
    if (!user?.id) return { error: "Sign in to access the admin dashboard.", status: 401 };
    if (!(await isAdminUser(user))) {
      return { error: "This account is not authorized to access the admin dashboard.", status: 403 };
    }

    return { userId: user.id, email: user.email };
  } catch (error) {
    unstable_rethrow(error);
    console.error("Could not initialize admin session verification:", error);
    return { error: "Could not verify your account session.", status: 503 };
  }
}
