"use client";

import { useState } from "react";
import { requestAdminPasswordReset, requestStudentPasswordReset } from "../../actions/auth";
import styles from "../admin.module.css";

export default function AdminForgotPassword({ student = false }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [requested, setRequested] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");
    setBusy(true);

    try {
      const result = await (student ? requestStudentPasswordReset : requestAdminPasswordReset)(new FormData(event.currentTarget));
      if (result.error) {
        setError(result.error);
        return;
      }

      setRequested(true);
    } catch (submitError) {
      setError(submitError.message || "Could not request a password reset.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className={styles.accessPage}>
      <section className={styles.accessCard}>
        <div className={styles.eyebrow}>PROJECTPILOT / {student ? "STUDENT" : "ADMIN"}</div>
        <h1>Reset your password</h1>
        <p>Enter the email address you used to create your account.</p>

        {error && <div className={styles.error} role="alert">{error}</div>}
        {requested ? (
          <div className={styles.success} role="status">
            If the account is eligible, check your inbox and spam folder for the reset link.
          </div>
        ) : (
          <form className={styles.loginForm} onSubmit={handleSubmit}>
            <div className="form-group">
              <label className="form-label" htmlFor="admin-reset-email">Email address</label>
              <input
                className="form-input"
                id="admin-reset-email"
                name="email"
                type="email"
                autoComplete="email"
                maxLength={254}
                required
              />
            </div>
            <button className="btn btn-primary btn-sm" type="submit" disabled={busy}>
              {busy ? "Sending..." : "Send reset link"}
            </button>
          </form>
        )}

        <a href={student ? "/?signin=1" : "/admin/login"}>Return to sign in</a>
      </section>
    </main>
  );
}
