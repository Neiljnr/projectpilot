"use client";

import { useState } from "react";
import { resetAdminPassword } from "../../actions/auth";
import styles from "../admin.module.css";

export default function AdminResetPassword({ student = false }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [reset, setReset] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");
    setBusy(true);

    try {
      const formData = new FormData(event.currentTarget);
      const token = new URLSearchParams(window.location.search).get("token") || "";
      formData.set("token", token);

      const result = await resetAdminPassword(formData);
      if (result.error) {
        setError(result.error);
        return;
      }

      window.history.replaceState(null, "", window.location.pathname);
      setReset(true);
    } catch (submitError) {
      setError(submitError.message || "Could not reset the password.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className={styles.accessPage}>
      <section className={styles.accessCard}>
        <div className={styles.eyebrow}>PROJECTPILOT / {student ? "STUDENT" : "ADMIN"}</div>
        <h1>Choose a new password</h1>
        <p>Use a password between 8 and 128 characters.</p>

        {error && <div className={styles.error} role="alert">{error}</div>}
        {reset ? (
          <>
            <div className={styles.success} role="status">Your password has been updated.</div>
            <a href={student ? "/?signin=1" : "/admin/login"}>Sign in</a>
          </>
        ) : (
          <form className={styles.loginForm} onSubmit={handleSubmit}>
            <div className="form-group">
              <label className="form-label" htmlFor="admin-new-password">New password</label>
              <input
                className="form-input"
                id="admin-new-password"
                name="password"
                type="password"
                autoComplete="new-password"
                minLength={8}
                maxLength={128}
                required
              />
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="admin-confirm-password">Confirm new password</label>
              <input
                className="form-input"
                id="admin-confirm-password"
                name="confirmPassword"
                type="password"
                autoComplete="new-password"
                minLength={8}
                maxLength={128}
                required
              />
            </div>
            <button className="btn btn-primary btn-sm" type="submit" disabled={busy}>
              {busy ? "Updating..." : "Update password"}
            </button>
          </form>
        )}

        {!reset && <a href={student ? "/?signin=1" : "/admin/login"}>Return to sign in</a>}
      </section>
    </main>
  );
}
