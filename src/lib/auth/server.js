import { createNeonAuth } from "@neondatabase/auth/next/server";
import { getDatabase } from "../database";
import { isAdminUser } from "../admin";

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
    const { data, error } = await getAuth().getSession();
    if (error) {
      console.error("Could not verify account session:", error);
      return { error: "Could not verify your account session.", status: 503 };
    }
    if (!data?.user?.id) {
      return { error: "Sign in to use AI generation.", status: 401 };
    }
    const user = data.user;
    let isAdmin = false;
    try { isAdmin = await isAdminUser(user); } catch (error) {
      console.error("Could not verify account access role:", error);
      return { error: "Could not verify your account access.", status: 503 };
    }
    if (!isAdmin) {
      const sql = getDatabase();
      const rows = await sql`SELECT status FROM projectpilot_waitlist WHERE user_id = ${user.id} LIMIT 1`;
      if (rows[0]?.status !== "approved") {
        return { error: "Your account is on the waitlist while we finish updates.", status: 403, waitlisted: true };
      }
    }
    return { userId: user.id };
  } catch (error) {
    console.error("Could not initialize account session verification:", error);
    return { error: "Could not verify your account session.", status: 503 };
  }
}
