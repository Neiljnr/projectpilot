import { readiness } from "../../lib/readiness.mjs";
import styles from "./admin.module.css";

export default function Readiness({data}) {
  const {stats,summary,usage,budget} = data;
  const goals = readiness(stats);
  const slow = stats.filter(r => r.feature.startsWith("LCP "));
  const throttled = stats.filter(s => s.feature.startsWith("generate-")).reduce((n,s) => n+s.throttled,0);
  const spend = Number(usage.spend);
  const tested = goals.filter(g => g.total > 0).length;
  return (
    <>
      <h3>Launch checks · Last 7 days</h3>
      <p>{goals.filter(g => g.met).length} of {goals.length} targets met · {goals.length-tested} awaiting data</p>
      {summary.critical > 0 && <p role="alert" className={styles.warning}>{summary.critical} open critical reports. Resolve and retest before launch.</p>}
      {throttled > 0 && <p role="alert" className={styles.warning}>{throttled} generation requests reached a rate or quota limit. Check provider limits.</p>}
      <p>Platform AI this month · estimated USD {Number.isFinite(spend)?spend.toFixed(3):"unknown"}{budget ? " of " + budget : " · no budget configured"} · {usage.unpriced} unpriced requests</p>
      {budget > 0 && spend >= budget * 0.8 && <p className={styles.warning} role="alert">Estimated AI cost reached {Math.floor(spend*100/budget)}% of budget.</p>}
      {goals.map(g => <div key={g.label} className={styles.result}>
        <span>{g.label} · target {g.target}%</span>
        <strong className={g.total && !g.met ? styles.warning : undefined}>{g.total ? g.rate.toFixed(1) + "% (" + g.total + ") " + (g.met ? "Met" : "Below target") : "Awaiting data"}</strong>
      </div>)}
      <p>Export rates measure file preparation or opening print, not final saves. Browser timings are estimates. Check sample sizes and manually verify privacy, data recovery and academic quality before launch.</p>
      <details><summary>Devices, network and satisfaction</summary>
        <p>Connection speed classes are browser estimates. Provider names come from tester feedback.</p>
        {slow.map(r => <p key={r.feature}>{r.feature} · {r.average} ms average across {r.requests} visits</p>)}
        <p>All-time satisfaction target 4/5 · {summary.rating ? summary.rating + "/5" : "Awaiting ratings"}</p>
        {data.segments.map(s => <div className={styles.result} key={JSON.stringify([s.device,s.network])}>
          <span>{s.device} · {s.network}</span><span>{s.rating}/5 · {s.reports} reports</span>
        </div>)}
      </details>
    </>
  );
}
