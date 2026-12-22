import { useState } from "react";
import Modal from "../Modal";
import styles from "./admin.module.css";

const labels = {
  rename: "Save name",
  revoke: "Sign out everywhere",
  suspend: "Suspend account",
  restore: "Restore access",
  delete: "Permanently delete account"
};

export default function ManageAccount({user, close, onSaved}) {
  const [action, setAction] = useState("rename");
  const [name, setName] = useState(user.name || "");
  const [confirmation, setConfirmation] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const deleting = action === "delete";
  const count = user.projects.length;
  function dismiss() { if (!busy) close(); }
  async function submit(event) {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      const response = await fetch("/api/admin/accounts", {
        method:"POST",
        headers: {"Content-Type":"application/json","x-projectpilot":"manage-account"},
        body:JSON.stringify({
          userId:user.userId, email:user.email, revision:user.revision,
          action, name, confirmation, projectCount:count
        })
      });
      const result = await response.json();
      if (!response.ok || !result.saved) throw new Error(result.error || "Update failed.");
      onSaved(action);
    } catch (err) {
      setError(err.message || "Could not reach the server.");
      setBusy(false);
    }
  }
  return (
    <Modal label="Manage account" className="modal-overlay" onClick={dismiss}>
      <form className={"modal-card " + styles.accountCard} onClick={e => e.stopPropagation()} onSubmit={submit}>
        <h2>Manage account</h2>
        <p>{user.email} · {user.suspended ? "Suspended" : "Active"}</p>
        <label>Action
          <select value={action} disabled={busy} onChange={e => {
            setAction(e.target.value);
            setError("");
            setConfirmation("");
          }}>
            <option value="rename">Edit display name</option>
            <option value="revoke">Sign out everywhere</option>
            {user.suspended ? <option value="restore">Restore access</option> : <option value="suspend">Suspend account</option>}
            <option value="delete">Delete account</option>
          </select>
        </label>
        {action === "rename" && <label>Display name
          <input required maxLength={100} value={name} disabled={busy} onChange={e => setName(e.target.value)} />
        </label>}
        {action === "revoke" && <p>End all current sessions. The student can sign in again.</p>}
        {action === "suspend" && <p>Sign the student out and block access until restored. Saved projects will stay intact.</p>}
        {action === "restore" && <p>The student will be able to sign in again.</p>}
        {deleting && <>
          <p className={styles.warning}>This permanently removes the account, all {count} saved {count === 1 ? "project" : "projects"}, sessions, checklist and activity history. Separately submitted feedback remains. This cannot be undone.</p>
          <label>Type {user.email} to confirm
            <input autoComplete="off" required disabled={busy} value={confirmation} onChange={e => setConfirmation(e.target.value)} />
          </label>
        </>}
        {error && <p role="alert" className={styles.warning}>{error}</p>}
        <div className={styles.controls}>
          <button type="button" disabled={busy} onClick={dismiss}>Cancel</button>
          <button type="submit" className={deleting ? styles.destroy : styles.apply}
            disabled={busy || (deleting && confirmation !== user.email) ||
              (action === "rename" && (!name.trim() || name.trim() === user.name))}>
            {busy ? "Updating…" : labels[action]}
          </button>
        </div>
      </form>
    </Modal>
  );
}
