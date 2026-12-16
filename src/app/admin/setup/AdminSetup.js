"use client";

import { useState } from "react";
import { setupAdminAccount } from "../../actions/auth";
import styles from "../admin.module.css";

export default function AdminSetup() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [complete, setComplete] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");

    const token = window.location.hash.slice(1);
    if (!token) {
      setError("This setup link is invalid or has expired.");
      return;
    }

    const formData = new FormData(event.currentTarget);
    formData.set("token", token);
    setBusy(true);

    try {
      const result = await setupAdminAccount(formData);
      if (result.error) {
        setError(result.error);
        return;
      }

      window.history.replaceState(null, "", window.location.pathname);
      setComplete(true);
    } catch (submitError) {
      setError(submitError.message || "Could not complete admin setup.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className={styles.accessPage}>
      <section className={styles.accessCard}>
        <div className={styles.eyebrow}>PROJECTPILOT / ADMIN</div>
        <h1>Set up administrator access</h1>
        {complete ? (
          <>
            <div className={styles.success} role="status">
              Your administrator account is ready.
            </div>
            <a href="/admin">Open the admin dashboard</a>
          </>
        ) : (
          <>
            <p>Create the email and password you will use to sign in.</p>
            <p className={styles.loginHint}>
              If this email already has a ProjectPilot account, enter that account&apos;s current password.
            </p>
            {error && <div className={styles.error} role="alert">{error}</div>}
            <form className={styles.loginForm} onSubmit={handleSubmit}>
              <div className="form-group">
                <label className="form-label" htmlFor="admin-setup-email">Email address</label>
                <input
                  className="form-input"
                  id="admin-setup-email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  autoCapitalize="none"
                  spellCheck="false"
                  maxLength={254}
                  required
                />
              </div>
              <div className="form-group">
                <label className="form-label" htmlFor="admin-setup-password">Password</label>
                <div className="password-input-wrapper">
                  <input
                    className="form-input"
                    id="admin-setup-password"
                    name="password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="new-password"
                    minLength={8}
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
              <div className="form-group">
                <label className="form-label" htmlFor="admin-setup-confirm-password">
                  Confirm password
                </label>
                <input
                  className="form-input"
                  id="admin-setup-confirm-password"
                  name="confirmPassword"
                  type={showPassword ? "text" : "password"}
                  autoComplete="new-password"
                  minLength={8}
                  maxLength={128}
                  required
                />
              </div>
              <button className="btn btn-primary btn-sm" type="submit" disabled={busy}>
                {busy ? "Setting up..." : "Create admin account"}
              </button>
            </form>
            <p className={styles.loginHint}>
              This private setup link can be used once and expires. Do not share it publicly.
            </p>
          </>
        )}
      </section>
    </main>
  );
}
