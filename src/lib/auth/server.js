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
    return { userId: data.user.id };
  } catch (error) {
    unstable_rethrow(error);
    console.error("Could not initialize account session verification:", error);
    return { error: "Could not verify your account session.", status: 503 };
  }
}
