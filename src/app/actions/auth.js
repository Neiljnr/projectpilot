"use server";

import { getAuth } from "../../lib/auth/server";
import { isAdminEmail } from "../../lib/admin";
import { recordCurrentAccountActivity } from "../../lib/activity";

export async function getAccountSession() {
  try {
    const { data, error } = await getAuth().getSession();
    if (error) {
      console.error("Could not retrieve the account session:", error);
      return { error: "Could not verify your account session." };
    }
    const user = data?.user || null;
    return {
      user: user ? { ...user, isAdmin: isAdminEmail(user.email) } : null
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

    await recordCurrentAccountActivity("account_created");
    return { success: true };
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

    await recordCurrentAccountActivity("account_signed_in");
    return { success: true };
  } catch (error) {
    console.error("Could not sign in:", error);
    return { error: error.message || "Could not sign in." };
  }
}

export async function signInAdminAccount(formData) {
  const email = String(formData.get("email") || "").trim().toLowerCase();
  if (!(process.env.ADMIN_EMAILS || "").trim()) {
    return { error: "Admin sign-in is not configured." };
  }
  if (!isAdminEmail(email)) {
    return { error: "This account is not authorized to access the admin dashboard." };
  }

  return signInAccount(formData);
}

export async function requestAdminMagicLink(formData) {
  const email = String(formData.get("email") || "").trim().toLowerCase();

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) {
    return { error: "Enter a valid email address." };
  }
  if (!(process.env.ADMIN_EMAILS || "").trim()) {
    return { error: "Admin sign-in is not configured." };
  }

  if (!isAdminEmail(email)) return { success: true };

  try {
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
  if (!(process.env.ADMIN_EMAILS || "").trim()) {
    return { error: "Admin password recovery is not configured. Contact the site administrator." };
  }

  if (!isAdminEmail(email)) return { success: true };

  try {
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
