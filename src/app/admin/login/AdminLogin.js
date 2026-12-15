"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { signInAdminAccount } from "../../actions/auth";
import styles from "../admin.module.css";

export default function AdminLogin() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");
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

  return (
    <main className={styles.accessPage}>
      <section className={styles.accessCard}>
        <div className={styles.eyebrow}>PROJECTPILOT / ADMIN</div>
        <h1>Administrator sign in</h1>
        <p>Sign in with an authorized account to view platform activity and project progress.</p>

        {error && <div className={styles.error} role="alert">{error}</div>}

        <form className={styles.loginForm} onSubmit={handleSubmit}>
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

        <a href="/admin/forgot-password">Forgot your password?</a>
        <p className={styles.loginHint}>Admin access is limited to authorized accounts.</p>
        <a href="/">Return to ProjectPilot</a>
      </section>
    </main>
  );
}
