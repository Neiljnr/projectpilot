import { useEffect, useState } from "react";
import Readiness from "./Readiness";
import { tasks } from "../../lib/beta.mjs";
import styles from "./admin.module.css";

export default function BetaReports({refresh}) {
  const [offset,setOffset] = useState(0);
  const [data,setData] = useState(null);
  const [error,setError] = useState("");
  const [busy,setBusy] = useState(false);
  const [revision,setRevision] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    setError("");
    setBusy(true);
    setData(null);
    fetch("/api/admin/beta?offset=" + offset, {cache:"no-store",signal:controller.signal})
      .then(async response => {
        const body = await response.json();
        if (!response.ok) throw new Error(body.error);
        if (!controller.signal.aborted) setData(body);
      })
      .catch(() => { if (!controller.signal.aborted) setError("Could not load beta reports. Refresh to retry."); })
      .finally(() => { if (!controller.signal.aborted) setBusy(false); });
    return () => controller.abort();
  }, [offset,refresh,revision]);

  async function resolve(report, change = {resolved:!report.resolved}) {
    setBusy(true);
    try {
      const response = await fetch("/api/admin/beta?id=" + report.id, {
        method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify(change)
      });
      if (!response.ok) throw new Error();
      setRevision(v => v+1);
    } catch {
      setError("Could not update this report.");
      setBusy(false);
    }
  }

  const failed = data?.stats.filter(s => s.feature.startsWith("generate-")).reduce((n,s) => n+s.errors,0);
  return (
    <section className={styles.panel} aria-label="Beta testing">
      <div className={styles.panelHeader}>
        <div><h2>Beta testing</h2>
          {data && !data.unavailable?.includes("ratings") && <p>{data.summary.open} open · {data.summary.reports} reports · {data.summary.rating ? data.summary.rating + "/5 average rating" : "No ratings yet"}</p>}
        </div>
      </div>
      {error && <p role="alert" className={styles.error}>{error}</p>}
      {busy && <p role="status">Updating reports…</p>}
      {data && <div className={styles.beta}>
        {data.unavailable?.length>0 && <p role="alert">Unavailable reports · {data.unavailable.join(", ")}. Missing values are unknown.</p>}
        <Readiness data={data} />
        <h3>API performance · Last 7 days</h3>
        <p>Unsuccessful generation requests · {data.unavailable?.includes("request statistics")?"Unknown":failed}. Times cover server processing. 4xx includes validation, sign-in and rate limits. 5xx covers server and provider failures. Token and cost totals above cover all time.</p>
        {data.stats.length ? <div className={styles.tableWrap}><table className={styles.userTable}>
          <thead><tr>{["Operation","Requests","Errors","4xx","5xx","Error codes","Last error hour","Average","Slowest"].map(h => <th key={h}>{h}</th>)}</tr></thead>
          <tbody>{data.stats.filter(s => !s.feature.startsWith("LCP ") && !s.feature.endsWith(" preparation")).map(s => <tr key={s.feature}><td>{s.feature}</td><td>{s.requests}</td><td>{s.errors}</td><td>{s.rejected}</td><td>{s.failures}</td><td>{s.codes?.join(", ") || "—"}</td><td>{s.lastError ? new Date(s.lastError).toLocaleString() : "—"}</td><td>{s.average} ms</td><td>{s.slowest} ms</td></tr>)}</tbody>
        </table></div> : <p>No measured requests yet.</p>}
        <details><summary>Feature usage by account · All time</summary>
          <p>Each account counts once per action. A request shows an attempt. Saved chapters include imported work. Review quality and failed requests separately.</p>
          {Object.entries(tasks).map(([task,title]) => {
            const counts = data.checks.find(c => c.task === task);
            return <div className={styles.result} key={task}><span>{title}</span><span>{counts?.used ?? "—"} accounts</span></div>;
          })}
        </details>
        <h3>Tester feedback</h3>
        {!data.unavailable?.includes("feedback") && !data.reports.length && <p>No reports on this page.</p>}
        {data.reports.map(report => {
          const d = report.details;
          return <details key={report.id}>
            <summary>{d.critical && "Critical ? "}{report.resolved ? "Resolved" : "Open"} · {d.feature} · {report.rating}/5 · {new Date(report.created_at).toLocaleString()} — {d.message.slice(0,80)}</summary>
            <p>{[d.name,d.institution,d.department].filter(Boolean).join(" · ") || "No name supplied"}</p>
            <p>{[d.device,d.network,d.browser,d.view,d.version].filter(Boolean).join(" · ")}</p>
            <p>{d.message}</p>
            {d.steps && <p><strong>Steps</strong><br/>{d.steps}</p>}
            {d.suggestion && <p><strong>Suggestion</strong><br/>{d.suggestion}</p>}
            {report.attached && <p><a href={"/api/admin/beta?id="+report.id} target="_blank" rel="noreferrer">View screenshot</a></p>}
            <button className={styles.refreshButton} disabled={busy} onClick={() => resolve(report,{critical:!d.critical})}>{d.critical ? "Clear critical flag" : "Mark critical"}</button>{" "}
            <button className={styles.refreshButton} disabled={busy} onClick={() => resolve(report)}>{report.resolved ? "Reopen" : "Mark resolved"}</button>
          </details>;
        })}
        {(offset > 0 || data.summary.reports > 20) && <div className={styles.result}>
          <button disabled={busy || !offset} className={styles.refreshButton} onClick={() => setOffset(offset-20)}>Newer</button>
          <button disabled={busy || offset+20 >= data.summary.reports} className={styles.refreshButton} onClick={() => setOffset(offset+20)}>Older</button>
        </div>}
      </div>}
    </section>
  );
}
