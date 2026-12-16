"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { requestAdminMagicLink, signInAdminAccount } from "../../actions/auth";
import styles from "../admin.module.css";

export default function AdminLogin() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [usePassword, setUsePassword] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const handlePasswordSubmit = async (event) => {
    event.preventDefault();
    setError("");
    setMessage("");
    setBusy(true);

    try {
      const result = await signInAdminAccount(new FormData(event.currentTarget));
      if (result.error) {
        setError(result.error);
        return;
      }

      router.replace("/admin");
    } catch (submitError) {
      setError(submitError.message || "Could not sign in to the admin dashboard.");
    } finally {
      setBusy(false);
    }
  };

  const handleMagicLinkSubmit = async (event) => {
    event.preventDefault();
    setError("");
    setMessage("");
    setBusy(true);

    try {
      const result = await requestAdminMagicLink(new FormData(event.currentTarget));
      if (result.error) {
        setError(result.error);
        return;
      }

      setMessage("If this is an authorized admin account, a sign-in link will arrive shortly. It expires in 5 minutes.");
    } catch (submitError) {
      setError(submitError.message || "Could not request a sign-in link.");
    } finally {
      setBusy(false);
    }
  };

  const toggleSignInMethod = () => {
    setError("");
    setMessage("");
    setUsePassword((enabled) => !enabled);
  };

  return (
    <main className={styles.accessPage}>
      <section className={styles.accessCard}>
        <div className={styles.eyebrow}>PROJECTPILOT / ADMIN</div>
        <h1>Administrator sign in</h1>
        <p>
          {usePassword
            ? "Sign in with the password for your authorized admin account."
            : "Enter your authorized admin email and we will send a one-time sign-in link."}
        </p>

        {error && <div className={styles.error} role="alert">{error}</div>}
        {message && <div className={styles.success} role="status">{message}</div>}

        {usePassword ? (
          <form className={styles.loginForm} onSubmit={handlePasswordSubmit}>
            <div className="form-group">
              <label className="form-label" htmlFor="admin-email">Email address</label>
              <input
                className="form-input"
                id="admin-email"
                name="email"
                type="email"
                autoComplete="username"
                maxLength={254}
                required
              />
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="admin-password">Password</label>
              <div className="password-input-wrapper">
                <input
                  className="form-input"
                  id="admin-password"
                  name="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  maxLength={128}
                  required
                />
                <button
                  type="button"
                  className="password-visibility-toggle"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  aria-pressed={showPassword}
                  onClick={() => setShowPassword((visible) => !visible)}
                >
                  {showPassword ? "Hide" : "Show"}
                </button>
              </div>
            </div>
            <button className="btn btn-primary btn-sm" type="submit" disabled={busy}>
              {busy ? "Signing in..." : "Sign in to admin"}
            </button>
          </form>
        ) : (
          <form className={styles.loginForm} onSubmit={handleMagicLinkSubmit}>
            <div className="form-group">
              <label className="form-label" htmlFor="admin-magic-email">Email address</label>
              <input
                className="form-input"
                id="admin-magic-email"
                name="email"
                type="email"
                autoComplete="email"
                maxLength={254}
                required
              />
            </div>
            <button className="btn btn-primary btn-sm" type="submit" disabled={busy}>
              {busy ? "Sending..." : "Email me a sign-in link"}
            </button>
          </form>
        )}

        <button className={styles.loginToggle} type="button" onClick={toggleSignInMethod}>
          {usePassword ? "Use an email sign-in link instead" : "Use a password instead"}
        </button>
        {usePassword && <a href="/admin/forgot-password">Forgot your password?</a>}
        <p className={styles.loginHint}>Only authorized admin emails can access the dashboard.</p>
        <a href="/">Return to ProjectPilot</a>
      </section>
    </main>
  );
}
