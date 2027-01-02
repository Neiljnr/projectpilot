import React from "react";
import Modal from "./Modal";

export default function Account({
  topicsAfterAuth,
  setIsAccountModalOpen,
  setShowAccountPassword,
  accountMode,
  handleAccountSubmit,
  showAccountPassword,
  accountError,
  accountNotice,
  setAccountMode,
  setAccountError,
  setAccountNotice,
  accountBusy
}) {
  return (
    <Modal label="Account"
      className="modal-overlay"
      onClick={() => {
        setIsAccountModalOpen(false);
        setShowAccountPassword(false);
      }}
    >
      <div
        className="modal-card"
        style={{ maxWidth: "480px" }}
        onClick={(event) => event.stopPropagation()}
      >
        <div className="modal-header">
          <div>
            <h2 id="account-dialog-title" style={{ color: "#ffffff", fontSize: "1.25rem" }}>
              {accountMode === "sign-up" ? "Create your account" : "Sign in to ProjectPilot"}
            </h2>
            <p style={{ color: "var(--text-secondary)", fontSize: "0.85rem", marginTop: "4px" }}>
              {topicsAfterAuth ? "Get three project ideas for your department after signing in. No documents needed." : "Save your project and continue writing on another device."}
            </p>
          </div>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            aria-label="Close account dialog"
            onClick={() => {
              setIsAccountModalOpen(false);
              setShowAccountPassword(false);
            }}
          >
            ✕
          </button>
        </div>
        <form onSubmit={handleAccountSubmit}>
          <div className="modal-body">
            {accountMode === "sign-up" && (
              <div className="form-group">
                <label className="form-label" htmlFor="account-name">Name</label>
                <input className="form-input" id="account-name" name="name" autoComplete="name" maxLength={100} required />
              </div>
            )}
            <div className="form-group">
              <label className="form-label" htmlFor="account-email">Email address</label>
              <input className="form-input" id="account-email" name="email" type="email" autoComplete="email" maxLength={254} required />
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="account-password">Password</label>
              <div className="password-input-wrapper">
                <input
                  className="form-input"
                  id="account-password"
                  name="password"
                  type={showAccountPassword ? "text" : "password"}
                  autoComplete={accountMode === "sign-up" ? "new-password" : "current-password"}
                  minLength={8}
                  maxLength={128}
                  required
                />
                <button
                  type="button"
                  className="password-visibility-toggle"
                  aria-label={showAccountPassword ? "Hide password" : "Show password"}
                  aria-pressed={showAccountPassword}
                  onClick={() => setShowAccountPassword((visible) => !visible)}
                >
                  {showAccountPassword ? "Hide" : "Show"}
                </button>
              </div>
            </div>
            <p style={{ color: "var(--text-muted)", fontSize: "0.78rem", marginBottom: "14px" }}>
              Your project drafts and uploaded-document extracts are stored in your Neon account.
            </p>
            {accountMode === "sign-in" && (
              <p style={{marginBottom:14}}><a href="/forgot-password" style={{color:"#a5b4fc",textDecoration:"underline"}}>Forgot password?</a></p>
            )}
            {accountError && (
              <p role="alert" style={{ color: "#fca5a5", fontSize: "0.88rem", marginBottom: "14px" }}>
                {accountError}
              </p>
            )}
            {accountMode === "sign-up" && <p className="upload-help">Free beta for 25 students. New accounts join the waiting list. AI tools require approval. Read the <a className="info-link" href="/terms" target="_blank" rel="noopener">beta terms</a> and <a className="info-link" href="/privacy" target="_blank" rel="noopener">privacy notice</a>.</p>}
            {accountNotice && (
              <p role="status" style={{ color: "var(--emerald-400)", fontSize: "0.88rem", marginBottom: "14px" }}>
                {accountNotice}
              </p>
            )}
          </div>
          <div className="modal-footer" style={{ justifyContent: "space-between", flexWrap: "wrap" }}>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => {
                setAccountMode(accountMode === "sign-up" ? "sign-in" : "sign-up");
                setShowAccountPassword(false);
                setAccountError("");
                setAccountNotice("");
              }}
              disabled={accountBusy}
            >
              {accountMode === "sign-up" ? "Already have an account? Sign in" : "New here? Create an account"}
            </button>
            <button className="btn btn-primary btn-sm" type="submit" disabled={accountBusy}>
              {accountBusy ? "Please wait..." : accountMode === "sign-up" ? "Create account" : "Sign in"}
            </button>
          </div>
        </form>
      </div>
    </Modal>
  );
}
