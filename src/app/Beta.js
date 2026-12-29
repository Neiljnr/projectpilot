import { useEffect, useState } from "react";
import { features, tasks } from "../lib/beta.mjs";
import Modal from "./Modal";
import styles from "./beta.module.css";

function Progress() {
  const [checks, setChecks] = useState(null);
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/beta/checklist", {cache:"no-store", signal:controller.signal})
      .then(response => response.ok ? response.json() : Promise.reject())
      .then(data => { if (!controller.signal.aborted) setChecks(data); })
      .catch(() => { if (!controller.signal.aborted) setChecks(false); });
    return () => controller.abort();
  }, [retry]);
  if (checks === null) return <p role="status">Loading your activity…</p>;
  if (!checks) return <p role="alert">Couldn’t load your activity. <button className="btn btn-secondary btn-sm" onClick={() => {setChecks(null);setRetry(retry+1);}}>Retry</button></p>;
  const entries = Object.entries(tasks);
  const done = entries.filter(([key]) => checks[key] === true).length;
  return <>
    <div className={styles.summary}>
      <strong>{done} of {entries.length} actions recorded</strong>
      <progress aria-label="Recorded actions" value={done} max={entries.length}/>
      <p>Updated automatically from your account. Only try what helps your project.</p>
    </div>
    {entries.map(([key,title]) => <div key={key} className={styles.task}>
      <span>{title}</span>
      <span className={checks[key] === true ? styles.used : styles.pending}>{checks[key] === true ? "✓ Recorded" : "No record"}</span>
    </div>)}
    <p className={styles.note}>Requests count as attempts. Imported text counts as saved work. Your supervisor can help you check the content.</p>
  </>;
}

export default function Beta({user, view, close}) {
  const [testing, setTesting] = useState(false);
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");
  async function send(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setError("");
    if (form.get("screenshot")?.size > 2097152) {
      setError("Choose an image smaller than 2 MB.");
      return;
    }
    form.set("view", view);
    form.set("browser", navigator.userAgent.match(/(?:EdgA?|OPR)\/[\d.]+/)?.[0] ||
      navigator.userAgent.match(/(?:Firefox|FxiOS|Chrome|CriOS|Version)\/[\d.]+/)?.[0] || "Unknown");
    setBusy(true);
    try {
      const response = await fetch("/api/beta/feedback", {method:"POST",headers:{"x-projectpilot":"feedback"},body:form});
      const result = await response.json();
      if (response.ok && result.saved) setSent(true);
      else setError(result.error || "Please try again.");
    } catch {
      setError("Could not send feedback. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }
  function dismiss() { if (!busy) close(); }
  return (
    <Modal label="Feedback and activity" className="modal-overlay" onClick={dismiss}>
      <div className={"modal-card " + styles.card} onClick={e => e.stopPropagation()}>
        <div className={styles.bar}>
          <div><span className={styles.kicker}>PROJECTPILOT  /  BETA</span><h2>{testing ? "Your activity" : "Help shape ProjectPilot"}</h2></div>
          <button type="button" className="btn btn-ghost" aria-label="Close feedback" onClick={dismiss}>×</button>
        </div>
        {user && <div className={styles.tabs}>
          <button aria-pressed={!testing} onClick={() => setTesting(false)}>Feedback</button>
          <button aria-pressed={testing} onClick={() => setTesting(true)}>My activity</button>
        </div>}
        <div hidden={testing}>
          {sent ? <div role="status"><h3>Thank you for testing ProjectPilot.</h3><p>Your feedback reached the team.</p>
            <button className="btn btn-secondary" onClick={() => setSent(false)}>Send another report</button></div> :
          <form onSubmit={send}>
            <fieldset className={styles.rating}>
              <legend>How was your experience?</legend>
              <div>{["Poor","Fair","Okay","Good","Great"].map((label,i) =>
                <label key={label}>
                  <input type="radio" name="rating" required value={i+1} aria-label={label}/>
                  <span><b aria-hidden="true">{i+1}</b>{label}</span>
                </label>)}</div>
            </fieldset>
            <label>Which feature?<select name="feature" required defaultValue=""><option value="" disabled>Choose a feature</option>{features.map(f => <option key={f}>{f}</option>)}</select></label>
            <label>What should we keep or improve?<textarea name="message" rows={3} required maxLength={2000} placeholder="I liked… / I got stuck when…" /></label>
            <details><summary>Add details or a screenshot</summary>
            <label>Steps to reproduce (optional)<textarea name="steps" rows={2} maxLength={1200} /></label>
            <label>Suggested improvement (optional)<textarea name="suggestion" rows={2} maxLength={1000} /></label>
            <div className={styles.pair}>
              <label>Device<input name="device" placeholder="e.g. Android phone" maxLength={100} defaultValue={/iPhone|Android|Mobile/.test(navigator.userAgent) ? "Mobile" : "Computer"} /></label>
              <label>Network (optional)<input name="network" placeholder="e.g. Airtel 4G" maxLength={100} /></label>
            </div>
            
              <label>Name<input name="name" maxLength={100} /></label>
              <label>Department<input name="department" maxLength={100} /></label>
              <label>Institution<input name="institution" maxLength={100} /></label>
            <label>Screenshot (optional, up to 2 MB)<input type="file" name="screenshot" accept="image/png,image/jpeg,image/webp" /></label>
            <p className={styles.note}>Crop out personal information before attaching a PNG, JPEG or WebP.</p>
            </details>
            <p className={styles.note}>Admins see your answers, browser, current page, app version and time. Leave out passwords and private research.</p>
            {error && <p role="alert">{error}</p>}
            <button className="btn btn-primary" disabled={busy}>{busy ? "Sending…" : "Send feedback"}</button>
          </form>}
        </div>
        {testing && user && <Progress key={user.id} />}
      </div>
    </Modal>
  );
}
