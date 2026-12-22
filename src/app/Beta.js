import { useEffect, useState } from "react";
import { features, tasks, states } from "../lib/beta.mjs";
import Modal from "./Modal";
import styles from "./beta.module.css";

const localKey = "projectpilot_guest_checks_v1";

function Checklist({ signedIn }) {
  const [checks, setChecks] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    let current = true;
    async function load() {
      setError("");
      if (!signedIn) return JSON.parse(localStorage.getItem(localKey) || "{}");
      const response = await fetch("/api/beta/checklist", {cache:"no-store"});
      if (!response.ok) throw new Error();
      return response.json();
    }
    load().then(data => { if (current) setChecks(data); })
      .catch(() => { if (current) setError("Could not load your checklist."); });
    return () => { current = false; };
  }, [signedIn,retry]);

  async function update(task, state) {
    setBusy(true);
    setError("");
    try {
      let next = {...checks, [task]:state};
      if (signedIn) {
        const response = await fetch("/api/beta/checklist", {
          method:"PATCH", headers:{"Content-Type":"application/json"}, body:JSON.stringify({task,state})
        });
        if (!response.ok) throw new Error();
        next = await response.json();
      } else {
        localStorage.setItem(localKey, JSON.stringify(next));
      }
      setChecks(next);
    } catch {
      setError("Could not save this change. Try again.");
    } finally {
      setBusy(false);
    }
  }

  if (!checks) return error ? <p role="alert">{error} <button onClick={() => setRetry(retry+1)}>Retry</button></p> : <p>Loading checklist…</p>;
  const values = Object.keys(tasks).map(key => checks[key]);
  const passed = values.filter(v => v === "Passed").length;
  const failed = values.filter(v => v === "Failed").length;
  return (
    <div>
      <p>Use sample documents. Mark each task after trying it and report any failures under Feedback.</p>
      <p className={styles.note}>{signedIn ? "Saved to your account. Admins see totals by task." : "Guest progress stays in this browser. Sign in before testing to use a separate synced checklist."}</p>
      <strong aria-live="polite">{passed + failed} of {values.length} tested · {passed} passed · {failed} failed</strong>
      <progress max={values.length} value={passed + failed} aria-label="Tasks tested" />
      {error && <p role="alert">{error}</p>}
      {Object.entries(tasks).map(([key,title]) => (
        <label className={styles.task} key={key}>
          {title}
          <select disabled={busy} value={checks[key] || "Untested"} onChange={e => update(key, e.target.value)}>
            {states.map(state => <option key={state}>{state}</option>)}
          </select>
        </label>
      ))}
    </div>
  );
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
    <Modal label="Beta testing" className="modal-overlay" onClick={dismiss}>
      <div className={"modal-card " + styles.card} onClick={e => e.stopPropagation()}>
        <div className={styles.bar}>
          <h2>Beta testing</h2>
          <button type="button" className="btn btn-ghost" aria-label="Close beta testing" onClick={dismiss}>×</button>
        </div>
        <div className={styles.tabs}>
          <button aria-pressed={!testing} onClick={() => setTesting(false)}>Feedback</button>
          <button aria-pressed={testing} onClick={() => setTesting(true)}>Testing checklist</button>
        </div>
        <div hidden={testing}>
          {sent ? <div role="status"><h3>Thank you for testing ProjectPilot.</h3><p>Your feedback reached the team.</p>
            <button className="btn btn-secondary" onClick={() => setSent(false)}>Send another report</button></div> :
          <form onSubmit={send}>
            <p className={styles.note}>Report a problem or suggest an improvement. Admins can see your answers, browser version, current screen, app version and submission time. Leave out passwords, API keys and private research.</p>
            <div className={styles.pair}>
              <label>Feature<select name="feature" required defaultValue=""><option value="" disabled>Choose a feature</option>{features.map(f => <option key={f}>{f}</option>)}</select></label>
              <label>Overall rating<select name="rating" required defaultValue=""><option value="" disabled>Rate your experience</option>{["1 · Poor","2 · Fair","3 · OK","4 · Good","5 · Excellent"].map((v,i) => <option key={v} value={i+1}>{v}</option>)}</select></label>
            </div>
            <label>What happened?<textarea name="message" rows={3} required maxLength={2000} placeholder="What did you expect, and what did you see?" /></label>
            <label>Steps to reproduce (optional)<textarea name="steps" rows={2} maxLength={1200} /></label>
            <label>Suggested improvement (optional)<textarea name="suggestion" rows={2} maxLength={1000} /></label>
            <div className={styles.pair}>
              <label>Device<input name="device" placeholder="e.g. Android phone" maxLength={100} defaultValue={/iPhone|Android|Mobile/.test(navigator.userAgent) ? "Mobile" : "Computer"} /></label>
              <label>Network (optional)<input name="network" placeholder="e.g. Airtel 4G" maxLength={100} /></label>
            </div>
            <details><summary>About you (optional)</summary>
              <label>Name<input name="name" maxLength={100} /></label>
              <label>Department<input name="department" maxLength={100} /></label>
              <label>Institution<input name="institution" maxLength={100} /></label>
            </details>
            <label>Screenshot (optional, up to 2 MB)<input type="file" name="screenshot" accept="image/png,image/jpeg,image/webp" /></label>
            <p className={styles.note}>Crop out personal information before attaching a PNG, JPEG or WebP.</p>
            {error && <p role="alert">{error}</p>}
            <button className="btn btn-primary" disabled={busy}>{busy ? "Sending…" : "Send feedback"}</button>
          </form>}
        </div>
        {testing && <Checklist key={user?.id || "guest"} signedIn={!!user} />}
      </div>
    </Modal>
  );
}
