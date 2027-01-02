"use server";

import { recordMetric } from "../../lib/measure";
import { createHash } from "node:crypto";
import { activeUser, getAuth } from "../../lib/auth/server";
import {
  hasAdminConfiguration,
  isAdminEmailAuthorized,
  isAdminUser
} from "../../lib/admin";
import { getDatabase } from "../../lib/database";
import { recordCurrentAccountActivity } from "../../lib/activity";

export async function getAccountSession() {
  try {
    const { data, error } = await getAuth().getSession();
    if (error) {
      console.error("Could not retrieve the account session:", error);
      return { error: "Could not verify your account session." };
    }
    const user = await activeUser(data);
    let admin = false;
    if (user?.id) {
      try {
        admin = await isAdminUser(user);
      } catch (adminError) {
        console.error("Could not verify the account's admin role:", adminError);
      }
    }
    return {
      user: user ? { ...user, isAdmin: admin } : null
    };
  } catch (error) {
    console.error("Could not initialize the account session:", error);
    return { error: error.message || "Could not verify your account session." };
  }
}

export async function registerAccount(formData) {
  const start = performance.now();
  const result = await registerAccountInternal(formData);
  recordMetric("Registration", result.error ? (result.status || 400) : 200, Math.round(performance.now()-start));
  return result;
}

async function registerAccountInternal(formData) {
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
    const [policy]=await getDatabase()`SELECT paused FROM projectpilot_controls WHERE id=1`;
    if(policy?.paused) return {status:403,error:"Registration is paused. Existing users can still sign in."};
    const { error } = await getAuth().signUp.email({ name, email, password });
    if (error) return { status:Number(error.status)>=500?503:400,error: error.message || "Could not create your account." };

    await recordCurrentAccountActivity("account_created");
    return { success: true };
  } catch (error) {
    console.error("Could not create the account:", error);
    return { status:503,error: error.message || "Could not create your account." };
  }
}

export async function signInAccount(formData) {
  const start = performance.now();
  const result = await signInAccountInternal(formData);
  recordMetric("Sign in", result.error ? (result.status || 400) : 200, Math.round(performance.now()-start));
  return result;
}

async function signInAccountInternal(formData) {
  const email = String(formData.get("email") || "").trim().toLowerCase();
  const password = String(formData.get("password") || "");

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) {
    return { error: "Enter a valid email address." };
  }
  if (!password || password.length > 128) return { error: "Enter your password." };

  try {
    const { error } = await getAuth().signIn.email({ email, password });
    if (error) return { status:Number(error.status)>=500?503:401,error: error.message || "Could not sign in." };

    await recordCurrentAccountActivity("account_signed_in");
    return { success: true };
  } catch (error) {
    console.error("Could not sign in:", error);
    return { status:503,error: error.message || "Could not sign in." };
  }
}

export async function updateAccountProfile(formData) {
  const name = String(formData.get("name") || "").trim();
  if (!name || name.length > 100) return { error: "Enter a name of 1 to 100 characters." };

  try {
    const auth = getAuth();
    const { data: session, error: sessionError } = await auth.getSession();
    if (sessionError) return { error: "Could not verify your account session. Please try again." };
    if (!(await activeUser(session))) return { error: "Sign in to edit your profile." };

    const { error } = await auth.updateUser({ name });
    if (error) return { error: error.message || "Could not update your profile." };
    return { success: true, name };
  } catch (error) {
    console.error("Could not update the account profile:", error);
    return { error: error.message || "Could not update your profile." };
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
  return sendReset(formData, true);
}

export async function requestStudentPasswordReset(formData) {
  return sendReset(formData, false);
}

async function sendReset(formData, admin) {
  const email = String(formData.get("email") || "").trim().toLowerCase();

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) {
    return { error: "Enter a valid email address." };
  }
  if (admin && !hasAdminConfiguration()) {
    return { error: "Admin password recovery is not configured. Contact the site administrator." };
  }

  try {
    if (admin && !(await isAdminEmailAuthorized(email))) return { success: true };

    const siteUrl = process.env.SITE_URL || process.env.NEXT_PUBLIC_SITE_URL ||
      (process.env.NODE_ENV === "production" ? "https://projectpilot.com.ng" : "http://localhost:3000");
    const redirectTo = new URL(admin ? "/admin/reset-password" : "/reset-password", siteUrl).toString();
    const { error } = await getAuth().requestPasswordReset({ email, redirectTo });
    if (error) {
      console.error("Reset request failed", error?.status);
      return { error: "Could not send a reset email right now. Try again later." };
    }

    return { success: true };
  } catch (error) {
    console.error("Reset request failed", error?.status);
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
      console.error("Password update failed", error?.status);
      return { error: "This reset link is invalid or has expired. Request a new one." };
    }

    return { success: true };
  } catch (error) {
    console.error("Password update failed", error?.status);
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
