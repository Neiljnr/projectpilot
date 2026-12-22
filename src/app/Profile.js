import React from "react";
import Modal from "./Modal";

export default function Profile({
  profileBusy,
  setIsProfileModalOpen,
  handleProfileSubmit,
  profileName,
  setProfileName,
  accountUser,
  profileError
}) {
  return (
    <Modal label="Profile" className="modal-overlay" onClick={() => !profileBusy && setIsProfileModalOpen(false)}>
      <div
        className="modal-card"
        style={{ maxWidth: "480px" }}
        onClick={(event) => event.stopPropagation()}
      >
        <div className="modal-header">
          <div>
            <h2 id="profile-dialog-title" style={{ color: "#ffffff", fontSize: "1.25rem" }}>Edit profile</h2>
            <p style={{ color: "var(--text-secondary)", fontSize: "0.85rem", marginTop: "4px" }}>Update the name shown on your account.</p>
          </div>
          <button type="button" className="btn btn-ghost btn-sm" aria-label="Close profile dialog" onClick={() => setIsProfileModalOpen(false)}>
            ×
          </button>
        </div>
        <form onSubmit={handleProfileSubmit}>
          <div className="modal-body">
            <div className="form-group">
              <label className="form-label" htmlFor="profile-name">Name</label>
              <input
                className="form-input"
                id="profile-name"
                name="name"
                autoComplete="name"
                maxLength={100}
                value={profileName}
                onChange={(event) => setProfileName(event.target.value)}
                required
              />
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="profile-email">Email address</label>
              <input className="form-input" id="profile-email" value={accountUser.email || ""} readOnly />
            </div>
            {profileError && <p role="alert" style={{ color: "#fca5a5", fontSize: "0.88rem" }}>{profileError}</p>}
          </div>
          <div className="modal-footer">
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => setIsProfileModalOpen(false)} disabled={profileBusy}>Cancel</button>
            <button type="submit" className="btn btn-primary btn-sm" disabled={profileBusy}>{profileBusy ? "Saving…" : "Save profile"}</button>
          </div>
        </form>
      </div>
    </Modal>
  );
}
