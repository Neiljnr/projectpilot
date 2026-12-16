"use server";

import { createHash } from "node:crypto";
import { getAuth } from "../../lib/auth/server";
import {
  hasAdminConfiguration,
  isAdminEmailAuthorized,
  isAdminUser
} from "../../lib/admin";
import { getDatabase } from "../../lib/database";
import { recordCurrentAccountActivity } from "../../lib/activity";

async function getAccessStatus(userId, admin) {
  if (admin) return "approved";
  if (!process.env.DATABASE_URL) return "pending";
  const sql = getDatabase();
  const rows = await sql`SELECT status FROM projectpilot_waitlist WHERE user_id = ${userId} LIMIT 1`;
  return rows[0]?.status || "pending";
}

async function ensureWaitlistAccount(user) {
  if (!user?.id || !process.env.DATABASE_URL || await isAdminUser(user)) return;
  const sql = getDatabase();
  await sql`INSERT INTO projectpilot_waitlist (user_id) VALUES (${user.id}) ON CONFLICT (user_id) DO NOTHING`;
}

export async function getAccountSession() {
  try {
    const { data, error } = await getAuth().getSession();
    if (error) {
      console.error("Could not retrieve the account session:", error);
      return { error: "Could not verify your account session." };
    }
    const user = data?.user || null;
    let admin = false;
    if (user?.id) {
      try {
        admin = await isAdminUser(user);
      } catch (adminError) {
        console.error("Could not verify the account's admin role:", adminError);
      }
    }
    return {
      user: user ? { ...user, isAdmin: admin, accessStatus: await getAccessStatus(user.id, admin) } : null
    };
  } catch (error) {
    console.error("Could not initialize the account session:", error);
    return { error: error.message || "Could not verify your account session." };
  }
}

export async function registerAccount(formData) {
  const name = String(formData.get("name") || "").trim();
  const email = String(formData.get("email") || "").trim().toLowerCase();
  const password = String(formData.get("password") || "");

  if (!name || name.length > 100) return { error: "Enter a name of 1 to 100 characters." };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) {
    return { error: "Enter a valid email address." };
  }
  if (password.length < 8 || password.length > 128) {
    return { error: "Use a password between 8 and 128 characters." };
  }

  try {
    const { error } = await getAuth().signUp.email({ name, email, password });
    if (error) return { error: error.message || "Could not create your account." };

    const { data: sessionData } = await getAuth().getSession();
    let createdUser = sessionData?.user;
    if (!createdUser?.id && process.env.DATABASE_URL) {
      const sql = getDatabase();
      const users = await sql`SELECT id::text AS id, name, email FROM neon_auth."user" WHERE lower(email) = ${email} LIMIT 1`;
      createdUser = users[0] || null;
    }
    await ensureWaitlistAccount(createdUser);

    await recordCurrentAccountActivity("account_created");
    return { success: true, waitlisted: true };
  } catch (error) {
    console.error("Could not create the account:", error);
    return { error: error.message || "Could not create your account." };
  }
}

export async function signInAccount(formData) {
  const email = String(formData.get("email") || "").trim().toLowerCase();
  const password = String(formData.get("password") || "");

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) {
    return { error: "Enter a valid email address." };
  }
  if (!password || password.length > 128) return { error: "Enter your password." };

  try {
    const { error } = await getAuth().signIn.email({ email, password });
    if (error) return { error: error.message || "Could not sign in." };

    const { data: sessionData } = await getAuth().getSession();
    await ensureWaitlistAccount(sessionData?.user);

    await recordCurrentAccountActivity("account_signed_in");
    return { success: true };
  } catch (error) {
    console.error("Could not sign in:", error);
    return { error: error.message || "Could not sign in." };
  }
}

export async function signInAdminAccount(formData) {
  const email = String(formData.get("email") || "").trim().toLowerCase();
  if (!hasAdminConfiguration()) {
    return { error: "Admin sign-in is not configured." };
  }

  try {
    if (!(await isAdminEmailAuthorized(email))) {
      return { error: "This account is not authorized to access the admin dashboard." };
    }
    return signInAccount(formData);
  } catch (error) {
    console.error("Could not verify admin sign-in authorization:", error);
    return { error: "Could not verify admin access right now. Try again later." };
  }
}

export async function requestAdminMagicLink(formData) {
  const email = String(formData.get("email") || "").trim().toLowerCase();

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) {
    return { error: "Enter a valid email address." };
  }
  if (!hasAdminConfiguration()) {
    return { error: "Admin sign-in is not configured." };
  }

  try {
    if (!(await isAdminEmailAuthorized(email))) return { success: true };

    const { error } = await getAuth().signIn.magicLink({ email, callbackURL: "/admin" });
    if (error) {
      console.error("Could not request an admin magic link:", error);
      return { error: "Could not send a sign-in link right now. Try again later." };
    }

    return { success: true };
  } catch (error) {
    console.error("Could not request an admin magic link:", error);
    return { error: "Could not send a sign-in link right now. Try again later." };
  }
}

export async function requestAdminPasswordReset(formData) {
  const email = String(formData.get("email") || "").trim().toLowerCase();

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) {
    return { error: "Enter a valid email address." };
  }
  if (!hasAdminConfiguration()) {
    return { error: "Admin password recovery is not configured. Contact the site administrator." };
  }

  try {
    if (!(await isAdminEmailAuthorized(email))) return { success: true };

    const configuredSiteUrl = process.env.NEXT_PUBLIC_SITE_URL || process.env.VERCEL_PROJECT_PRODUCTION_URL;
    const siteUrl = configuredSiteUrl
      ? configuredSiteUrl.startsWith("http") ? configuredSiteUrl : `https://${configuredSiteUrl}`
      : "http://localhost:3000";
    const redirectTo = new URL("/admin/reset-password", siteUrl).toString();
    const { error } = await getAuth().requestPasswordReset({ email, redirectTo });
    if (error) {
      console.error("Could not request an admin password reset:", error);
      return { error: "Could not send a reset email right now. Try again later." };
    }

    return { success: true };
  } catch (error) {
    console.error("Could not request an admin password reset:", error);
    return { error: "Could not send a reset email right now. Try again later." };
  }
}

export async function setupAdminAccount(formData) {
  const token = String(formData.get("token") || "");
  const email = String(formData.get("email") || "").trim().toLowerCase();
  const password = String(formData.get("password") || "");
  const confirmPassword = String(formData.get("confirmPassword") || "");

  if (!/^[A-Za-z0-9_-]{32,128}$/.test(token)) {
    return { error: "This setup link is invalid or has expired." };
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) {
    return { error: "Enter a valid email address." };
  }
  if (password.length < 8 || password.length > 128) {
    return { error: "Use a password between 8 and 128 characters." };
  }
  if (password !== confirmPassword) {
    return { error: "The passwords do not match." };
  }
  if (!process.env.DATABASE_URL) {
    return { error: "Admin setup is not available right now. Contact the site administrator." };
  }

  const tokenHash = createHash("sha256").update(token, "utf8").digest("hex");

  try {
    const sql = getDatabase();
    const availableTokens = await sql`
      SELECT 1
      FROM projectpilot_admin_setup_tokens
      WHERE token_hash = ${tokenHash}
        AND used_at IS NULL
        AND expires_at > now()
      LIMIT 1
    `;
    if (!availableTokens.length) {
      return { error: "This setup link is invalid, expired, or has already been used." };
    }

    const auth = getAuth();
    const { error: signupError } = await auth.signUp.email({
      name: email.split("@")[0].slice(0, 100),
      email,
      password
    });
    const createdAccount = !signupError;
    if (signupError) {
      const { error: signinError } = await auth.signIn.email({ email, password });
      if (signinError) {
        console.error("Could not create or verify the admin account:", {
          signupError,
          signinError
        });
        return {
          error: "Could not create or sign in to this account. If it already exists, enter its current password."
        };
      }
    }

    const { data: sessionData, error: sessionError } = await auth.getSession();
    const user = sessionData?.user;
    if (sessionError || !user?.id || user.email?.trim().toLowerCase() !== email) {
      console.error("The new admin account session could not be verified:", sessionError);
      return {
        error: "The account was created, but admin setup could not be completed. Contact the site administrator."
      };
    }

    const admins = await sql`
      WITH consumed_token AS (
        UPDATE projectpilot_admin_setup_tokens
        SET used_at = now()
        WHERE token_hash = ${tokenHash}
          AND used_at IS NULL
          AND expires_at > now()
        RETURNING token_hash
      )
      INSERT INTO projectpilot_admins (user_id, email)
      SELECT ${user.id}, ${email}
      FROM consumed_token
      RETURNING user_id
    `;
    if (!admins.length) {
      return { error: "This setup link is invalid, expired, or has already been used." };
    }

    await recordCurrentAccountActivity(createdAccount ? "account_created" : "account_signed_in");
    return { success: true };
  } catch (error) {
    console.error("Could not complete admin account setup:", error);
    return {
      error: "Could not complete admin setup right now. Try again or contact the site administrator."
    };
  }
}

export async function resetAdminPassword(formData) {
  const token = String(formData.get("token") || "");
  const password = String(formData.get("password") || "");
  const confirmPassword = String(formData.get("confirmPassword") || "");

  if (!token || token.length > 2048) {
    return { error: "This reset link is invalid or has expired." };
  }
  if (password.length < 8 || password.length > 128) {
    return { error: "Use a password between 8 and 128 characters." };
  }
  if (password !== confirmPassword) {
    return { error: "The passwords do not match." };
  }

  try {
    const { error } = await getAuth().resetPassword({ newPassword: password, token });
    if (error) {
      console.error("Could not reset the admin password:", error);
      return { error: "This reset link is invalid or has expired. Request a new one." };
    }

    return { success: true };
  } catch (error) {
    console.error("Could not reset the admin password:", error);
    return { error: "Could not reset the password. Request a new link and try again." };
  }
}

export async function signOutAccount() {
  try {
    const { error } = await getAuth().signOut();
    return error ? { error: error.message || "Could not sign out." } : { success: true };
  } catch (error) {
    console.error("Could not sign out:", error);
    return { error: error.message || "Could not sign out." };
  }
}
