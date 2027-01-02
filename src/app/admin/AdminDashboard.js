"use client";

import { tasks } from "../../lib/beta.mjs";
import { useCallback, useEffect, useState } from "react";
import styles from "./admin.module.css";
import ManageAccount from "./ManageAccount";

function formatCurrency(value) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 4,
    maximumFractionDigits: 4
  }).format(Number(value) || 0);
}

function formatEstimate(value) {
  return value == null ? "—" : formatCurrency(value);
}

function formatDate(value) {
  if (!value) return "No activity recorded";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "No activity recorded"
    : new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(date);
}

function activityLabel(activity) {
  if (activity.eventType === "ai_request") {
    const operation = {
      chapter: "Chapter assistance",
      outline: "Guideline outline",
      abstract: "Abstract generation",
      visual: "Visual or table",
      image: "Image generation"
    }[activity.operation] || "AI request";
    return activity.chapterNumber
      ? `${operation} · Chapter ${activity.chapterNumber}`
      : operation;
  }
  if (activity.eventType === "project_created") return "Project created";
  if (activity.eventType === "project_completed") return "Project marked complete";
  if (activity.eventType === "project_reopened") return "Project reopened";
  if (activity.eventType === "account_created") return "Account created";
  if (activity.eventType === "account_signed_in") return "Signed in";
  return "Platform activity";
}

import Operations from "./Operations";
import BetaReports from "./BetaReports";

export default function AdminDashboard() {
  const [selected, setSelected] = useState(null);
  const [notice, setNotice] = useState("");
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [sort,setSort]=useState("created");
  const [search, setSearch] = useState("");

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/admin/overview", { cache: "no-store",signal:AbortSignal.timeout(20000) });
      const result = await response.json();
      if ([401,403].includes(response.status)) {setSelected(null);setData(null);}
      if (!response.ok) throw new Error(result.error || "Could not load the dashboard.");
      setData(result);
    } catch (loadError) {
      setError(loadError.message || "Could not load the dashboard.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  useEffect(()=>{
    const timer=setInterval(()=>{if(!document.hidden&&!selected&&!loading&&!document.querySelector("form:focus-within")&&!document.querySelector("#reports textarea")?.value) loadDashboard();},300000);
    return ()=>clearInterval(timer);
  },[selected,loading,loadDashboard]);
  const visibleUsers = (data?.users || []).filter((user) => {
    const query = search.trim().toLowerCase();
    return !query || `${user.name || ""} ${user.email || ""}`.toLowerCase().includes(query);
  }).sort((a,b)=>sort==="usage"?b.aiRequests-a.aiRequests:sort==="activity"?(Date.parse(b.lastActivityAt)||0)-(Date.parse(a.lastActivityAt)||0):0);
  const summary = data?.summary;
  const missing = label=>data?.warnings?.includes(label);

  return (
    <main id="overview" className={styles.page}>
      <div className={styles.shell}>
        <header className={styles.header}>
          <div>
            <div className={styles.eyebrow}>PROJECTPILOT / OPERATIONS</div>
            <h1>Platform dashboard</h1>
            <p>Account activity, project progress, and estimated Gemini usage.</p>
          </div>
          <div className={styles.headerActions}>
            <a className={styles.backLink} href="/">← Back to platform</a>
            <button className={styles.refreshButton} type="button" onClick={loadDashboard} disabled={loading}>
              {loading ? "Refreshing…" : "Refresh"}
            </button>
          </div>
        </header>
        <nav className={styles.jump}>{Object.entries({overview:"Overview",accounts:"Students & projects",analytics:"Analytics",cohort:"Beta access",reports:"Finance & reports",health:"Alerts",feedback:"Feedback",history:"History"}).map(([id,title])=><a key={id} href={"#"+id}>{title}</a>)}</nav>
        {data && <p role="status">{error?"Outdated figures · last successful update":"Updated"} {new Date(data.asOf).toLocaleString()} · All accounts unless specified</p>}

        <div className={styles.notice}>
          <span className={styles.noticeDot} />
          <p>
            Usage and activity are recorded from deployment onward. Cost figures are estimates at Google&apos;s
            published standard paid-tier rates, not invoice totals; free-tier usage, discounts, cached pricing,
            and key-owner billing can change actual charges.
          </p>
        </div>

        {error && <div className={styles.error} role="alert">{error}</div>}
        {selected && <ManageAccount user={selected} close={() => setSelected(null)} onSaved={action => {
          const messages = {rename:"Display name saved", revoke:"Sessions ended", suspend:"Account suspended", restore:"Access restored", delete:"Account deleted"};
          setNotice(messages[action] + " for " + selected.email);
          setSelected(null);
          loadDashboard();
        }} />}
        {!!data?.warnings?.length && (
          <div className={styles.notice} role="status">
            <span className={styles.noticeDot} />
            <p>
              Registered accounts loaded, but some optional dashboard data is unavailable: {data.warnings.join(", ")}.
              Affected totals may be incomplete. Check the connection and database schema.
            </p>
          </div>
        )}

        <section className={styles.metrics} aria-label="Platform metrics">
          <Metric label="Registered accounts" value={summary?.totalUsers ?? "—"} detail="All accounts" />
          {!missing("page visit data") && <Metric label="Page visits" value={summary?.totalPageViews ?? "—"} detail={`${summary?.uniqueVisitors ?? 0} unique visitors`} />}
          {!missing("page visit data") && <Metric label="Visits in 30 days" value={summary?.pageViews30Days ?? "—"} detail={`${summary?.visitors30Days ?? 0} unique visitors`} />}
          <Metric label="Active accounts" value={missing("usage data")||missing("project data")?"—":summary?.activeUsers30Days ?? "—"} detail="Saved or AI activity in 30 days" />
          {!missing("project data") && <Metric label="Saved projects" value={summary?.totalProjects ?? "—"} detail={`${summary?.completedProjects ?? 0} marked complete`} />}
          {!missing("usage data") && <><Metric label="Recorded AI calls" value={summary?.aiRequests ?? "—"} detail={`${Number(summary?.inputTokens || 0).toLocaleString()} input · ${Number(summary?.outputTokens || 0).toLocaleString()} output tokens`} />
          <Metric label="Estimated provider cost" value={summary ? formatEstimate(summary.estimatedCostUsd) : "—"} detail={`${formatEstimate(summary?.platformCostUsd)} platform keys · ${formatEstimate(summary?.studentKeyCostUsd)} student keys`} />
        </>}
        </section>

        {data && !error && <Operations data={data} reload={loadDashboard}/> }
        <div id="feedback">{data && !error && <BetaReports refresh={data} />}</div>
        {summary?.unpricedRequests > 0 && (
          <p className={styles.unpricedNote}>
            {summary.unpricedRequests} AI call{summary.unpricedRequests === 1 ? "" : "s"} had no supported usage-based price estimate.
          </p>
        )}

        <section id="accounts" className={styles.panel}>
          <div className={styles.panelHeader}>
            <div>
              <h2>Users and project progress</h2>
              <p>Progress is based on saved chapters containing text.</p>
            </div>
            <select className={styles.order} aria-label="Sort accounts" value={sort} onChange={e=>setSort(e.target.value)}><option value="created">Newest accounts</option><option value="usage">Most AI calls</option><option value="activity">Latest activity</option></select>
            <label className={styles.search}>
              <span className={styles.visuallyHidden}>Search users</span>
              <input
                type="search"
                placeholder="Search name or email"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />
            </label>
          </div>
          {notice && <p role="status" className={styles.notice}>{notice}</p>}
          {loading && !data ? (
            <div className={styles.emptyState}>Loading account activity…</div>
          ) : visibleUsers.length === 0 ? (
            <div className={styles.emptyState}>{search ? "No accounts match your search." : "No registered users yet."}</div>
          ) : (
            <div className={styles.tableWrap}>
              <table className={styles.userTable}>
                <thead>
                  <tr>
                    <th>Account</th>
                    <th>Projects / stage</th>
                    <th>AI calls</th>
                    <th>Tokens in / out</th>
                    <th>Est. cost</th>
                    <th>Last activity</th>
                  </tr>
                </thead>
                <tbody>
                  {visibleUsers.map((user) => (
                    <tr key={user.userId}>
                      <td>
                        <strong>{user.name || "Unnamed account"}</strong>
                        <span className={styles.secondaryText}>{user.email}</span>
                        {user.progress && <details style={{marginTop:8,whiteSpace:"normal"}}>
                          <summary style={{cursor:"pointer",color:"#a5b4fc"}}>Activity · {Object.keys(tasks).filter(k=>user.progress[k]).length} of {Object.keys(tasks).length}</summary>
                          {Object.entries(tasks).map(([key,title]) => <div key={key} style={{marginTop:5,color:user.progress[key]?"#6ee7b7":"#94a3b8"}}>{user.progress[key]?"✓":"–"} {title}</div>)}
                          <small>– No activity recorded</small>
                        </details>}
                        <div className={styles.accountRow}>
                          {user.protected ? <span>Protected admin</span> : <>
                            <span className={user.suspended ? styles.warning : undefined}>
                              {user.suspended ? "Suspended" : "Active"}
                            </span>
                            <button type="button" disabled={loading} aria-label={"Manage " + user.email}
                              onClick={() => { setNotice(""); setSelected(user); }}>Manage</button>
                          </>}
                        </div>
                      </td>
                      <td>
                        {user.projects.length ? (
                          <div className={styles.projectList}>
                            {user.projects.map((project) => (
                              <div className={styles.projectItem} key={project.id}>
                                <span className={styles.projectTitle}>{project.title || "Untitled project"}</span>
                                <span className={styles.stage}>{project.stage}</span>
                                <div className={styles.progressTrack} aria-label={`${project.completionPercent}% of chapters have saved content`}>
                                  <span style={{ width: `${project.completionPercent}%` }} />
                                </div>
                                <small>{project.chaptersWithContent}/{project.totalChapters} chapters · {project.completionPercent}%</small>
                              </div>
                            ))}
                          </div>
                        ) : (
                          <span className={styles.secondaryText}>No saved project</span>
                        )}
                      </td>
                      <td>{user.aiRequests.toLocaleString()}</td>
                      <td>{user.inputTokens.toLocaleString()} / {user.outputTokens.toLocaleString()}</td>
                      <td>
                        {formatEstimate(user.estimatedCostUsd)}
                        {user.unpricedRequests > 0 && <span className={styles.secondaryText}>{user.unpricedRequests} unpriced</span>}
                      </td>
                      <td>{formatDate(user.lastActivityAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section id="history" className={styles.panel}>
          <div className={styles.panelHeader}>
            <div>
              <h2>Recent activity</h2>
              <p>Latest 100 tracked actions; document contents are never included.</p>
            </div>
          </div>
          {loading && !data ? (
            <div className={styles.emptyState}>Loading recent activity…</div>
          ) : data?.activities?.length ? (
            <div className={styles.activityList}>
              {data.activities.map((activity) => (
                <article className={styles.activityItem} key={activity.id}>
                  <span className={styles.activityMarker} />
                  <div className={styles.activityBody}>
                    <strong>{activityLabel(activity)}</strong>
                    <span>{activity.name || activity.email || "Unknown account"} · {activity.email || "No email"}</span>
                    {activity.projectTitle && <small>{activity.projectTitle}</small>}
                  </div>
                  <div className={styles.activityMeta}>
                    {activity.eventType === "ai_request" && (
                      <>
                        <span>{Number(activity.inputTokens || 0).toLocaleString()} in / {Number(activity.outputTokens || 0).toLocaleString()} out</span>
                        <span>{activity.estimatedCostUsd == null ? "Unpriced" : formatCurrency(activity.estimatedCostUsd)}</span>
                      </>
                    )}
                    <time dateTime={activity.createdAt}>{formatDate(activity.createdAt)}</time>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <div className={styles.emptyState}>No activity has been recorded yet.</div>
          )}
        </section>

        <footer className={styles.footer}>
          Tracking starts when this version is deployed
          {data?.trackingStartedAt ? ` · first recorded event ${formatDate(data.trackingStartedAt)}` : ""}.
          Historical AI usage is not available.
        </footer>
      </div>
    </main>
  );
}

function Metric({ label, value, detail }) {
  return (
    <article className={styles.metric}>
      <span>{label}</span>
      <strong>{value}</strong>
      <small>{detail}</small>
    </article>
  );
}
