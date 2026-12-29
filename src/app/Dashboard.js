import React from "react";
import { countChapterWords } from "../lib/word-count";

export default function Dashboard({
  startTopics,
  accountUser,
  setIsNewProjectModalOpen,
  projectsError,
  accountReady,
  savedProjects,
  project,
  openSavedProject,
  setActiveView,
  loadingProjectId,
  updateProjectCompletion,
  setAccountMode,
  setAccountError,
  setAccountNotice,
  setIsAccountModalOpen,
  handleExportWord,
  setIsExportModalOpen,
  estimatedTotalPages,
  pageProgressPercent,
  totalWords,
  overallProgress,
  chaptersMeetingMinimum,
  CONSISTENCY_REVIEW_ITEMS,
  setCurrentChapter,
  setProject,
  currentChapter,
  persistProject
}) {
  return (
    <main className="dashboard-wrapper">
      <div className="container">
        <section className="glass-card" aria-labelledby="saved-projects-heading" style={{ padding: "24px", marginBottom: "28px" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "14px", flexWrap: "wrap", marginBottom: "18px" }}>
            <div>
              <h2 id="saved-projects-heading" style={{ color: "#ffffff", fontSize: "1.25rem" }}>Your Projects</h2>
              <p style={{ color: "var(--text-secondary)", fontSize: "0.85rem", marginTop: "3px" }}>
                {accountUser ? "Projects saved to your account, including completed work." : "Your current project is saved on this device."}
              </p>
            </div>
            <button className="btn btn-secondary btn-sm" onClick={startTopics}>Generate project topics</button>
            <button className="btn btn-primary btn-sm" onClick={() => setIsNewProjectModalOpen(true)}>
              + New Project
            </button>
          </div>

          {projectsError && (
            <p role="alert" style={{ color: "#fca5a5", fontSize: "0.88rem", marginBottom: "14px" }}>
              {projectsError}
            </p>
          )}

          {accountUser && !accountReady ? (
            <p role="status" style={{ color: "var(--text-secondary)", fontSize: "0.9rem" }}>Loading your saved projects...</p>
          ) : (accountUser ? savedProjects : project.id ? [project] : []).length > 0 ? (
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(250px, 1fr))", gap: "14px" }}>
              {(accountUser ? savedProjects : project.id ? [project] : []).map((savedProject) => {
                const isCompleted = Boolean(savedProject.completedAt);
                return (
                  <article
                    key={savedProject.id}
                    className="glass-card"
                    style={{
                      padding: "18px",
                      borderColor: savedProject.id === project.id ? "rgba(139, 92, 246, 0.6)" : undefined
                    }}
                  >
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "10px" }}>
                      <span className={`badge ${isCompleted ? "badge-emerald" : "badge-violet"}`}>
                        {isCompleted ? "Completed" : savedProject.id === project.id ? "In progress" : "Saved"}
                      </span>
                      {savedProject.id === project.id && (
                        <span style={{ color: "var(--text-muted)", fontSize: "0.75rem" }}>Current</span>
                      )}
                    </div>
                    <h3 style={{ color: "#ffffff", fontSize: "1rem", lineHeight: "1.4", marginTop: "12px", overflowWrap: "anywhere" }}>
                      {savedProject.title || "Untitled project"}
                    </h3>
                    <p style={{ color: "var(--text-secondary)", fontSize: "0.82rem", marginTop: "5px" }}>
                      {[savedProject.department, savedProject.institution].filter(Boolean).join(" • ") || "Academic project"}
                    </p>
                    <p style={{ color: "var(--text-muted)", fontSize: "0.75rem", marginTop: "8px" }}>
                      {savedProject.updatedAt
                        ? `Last saved ${new Date(savedProject.updatedAt).toLocaleDateString()}`
                        : "Saved on this device"}
                    </p>
                    <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", marginTop: "14px" }}>
                      <button
                        className="btn btn-primary btn-sm"
                        onClick={() => accountUser ? openSavedProject(savedProject.id) : setActiveView("studio")}
                        disabled={loadingProjectId === savedProject.id}
                      >
                        {loadingProjectId === savedProject.id
                          ? "Opening..."
                          : savedProject.id === project.id ? "Continue writing" : "Open project"}
                      </button>
                      {accountUser && (
                        <button
                          className="btn btn-secondary btn-sm"
                          onClick={() => updateProjectCompletion(savedProject.id, !isCompleted)}
                        >
                          {isCompleted ? "Reopen" : "Mark completed"}
                        </button>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          ) : (
            <div style={{ border: "1px dashed rgba(255,255,255,0.14)", borderRadius: "var(--radius-md)", padding: "22px", textAlign: "center" }}>
              <p style={{ color: "var(--text-secondary)", marginBottom: "12px" }}>
                No saved projects yet. Create a project and it will appear here.
              </p>
              {accountUser ? (
                <p style={{ color: "var(--text-muted)", fontSize: "0.8rem" }}>Your projects will stay available here whenever you sign in.</p>
              ) : (
                <button
                  className="btn btn-secondary btn-sm"
                  onClick={() => {
                    setAccountMode("sign-in");
                    setAccountError("");
                    setAccountNotice("");
                    setIsAccountModalOpen(true);
                  }}
                >
                  Sign in to sync projects across devices
                </button>
              )}
            </div>
          )}
        </section>

        {!project.id ? (
          <div className="glass-card" style={{ maxWidth: "720px", margin: "64px auto", padding: "36px", textAlign: "center" }}>
            <h1 style={{ color: "#ffffff", marginBottom: "12px" }}>Start with your project details</h1>
            <p style={{ color: "var(--text-secondary)", marginBottom: "24px" }}>
              Your dashboard will show your chapters, writing progress, supervisor feedback, and submission details after you create a project.
            </p>
            <button className="btn btn-primary" onClick={() => setIsNewProjectModalOpen(true)}>
              Set Up a Project
            </button>
          </div>
        ) : (
          <>
        <div className="dashboard-header">
          <div className="dashboard-greeting">
            <div className="badge badge-cyan" style={{ marginBottom: "8px" }}>
              Active Candidate • Matric: {project.matricNumber}
            </div>
            <h1>Welcome back, {project.studentName}</h1>
            <p>
              {project.degree} • {project.department}, {project.institution}
            </p>
          </div>

          <div style={{ display: "flex", gap: "10px", alignItems: "center", flexWrap: "wrap" }}>
            <button
              className="btn btn-secondary btn-sm"
              onClick={() => handleExportWord(3)}
              style={{
                border: "1px solid rgba(139, 92, 246, 0.6)",
                background: "rgba(139, 92, 246, 0.18)",
                color: "#f3e8ff",
                fontWeight: "600"
              }}
              title="Download Chapters 1 to 3 Proposal for departmental defense"
            >
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
                <polyline points="14 2 14 8 20 8"></polyline>
              </svg>
              <span>Download Ch 1–3 Proposal (.docx)</span>
            </button>
            <button className="btn btn-secondary btn-sm" onClick={() => handleExportWord()} title="Download Full 5-Chapter Project">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
                <polyline points="7 10 12 15 17 10"></polyline>
                <line x1="12" y1="15" x2="12" y2="3"></line>
              </svg>
              <span>Export Full Project (.docx)</span>
            </button>
            <button className="btn btn-secondary btn-sm" onClick={() => setIsExportModalOpen(true)} title="Choose between Proposal (Ch 1-3) or Full Project (PDF / Word)">
              <span>Export Options...</span>
            </button>
            <button className="btn btn-primary btn-sm" onClick={() => setActiveView("studio")}>
              <span>Continue Writing →</span>
            </button>
          </div>
        </div>

        {/* DASHBOARD STATS ROW */}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))", gap: "20px", marginBottom: "32px" }}>
          <div className="glass-card" style={{ padding: "20px", border: "1px solid rgba(139, 92, 246, 0.4)", background: "linear-gradient(135deg, rgba(139, 92, 246, 0.12), rgba(255, 255, 255, 0.03))" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <span style={{ fontSize: "0.85rem", color: "var(--violet-300)", fontWeight: "600" }}>📖 70+ Page Target</span>
              <span style={{ fontSize: "0.72rem", padding: "2px 8px", borderRadius: "10px", background: estimatedTotalPages >= 70 ? "rgba(16, 185, 129, 0.2)" : "rgba(139, 92, 246, 0.2)", color: estimatedTotalPages >= 70 ? "var(--emerald-400)" : "var(--violet-300)", fontWeight: "600" }}>
                {estimatedTotalPages >= 70 ? "Target Met! 🎉" : `${Math.max(0, 70 - estimatedTotalPages)} pgs to goal`}
              </span>
            </div>
            <div style={{ fontSize: "1.8rem", fontWeight: "800", color: "#ffffff", marginTop: "4px" }}>
              ~{estimatedTotalPages} <span style={{ fontSize: "0.95rem", color: "var(--text-muted)", fontWeight: "500" }}>/ 70+ pages</span>
            </div>
            <div style={{ width: "100%", height: "6px", background: "rgba(255, 255, 255, 0.1)", borderRadius: "3px", marginTop: "8px", overflow: "hidden" }}>
              <div style={{ width: `${pageProgressPercent}%`, height: "100%", background: "linear-gradient(90deg, var(--violet-500), var(--emerald-400))", borderRadius: "3px" }} />
            </div>
            <div style={{ fontSize: "0.76rem", color: "var(--text-muted)", marginTop: "6px" }}>
              {totalWords.toLocaleString()} chapter words + ~10 prelim pgs
            </div>
          </div>

          <div className="glass-card" style={{ padding: "20px" }}>
            <span style={{ fontSize: "0.85rem", color: "var(--text-secondary)" }}>Total Words Written</span>
            <div style={{ fontSize: "1.8rem", fontWeight: "800", color: "#ffffff", marginTop: "4px" }}>
              {totalWords.toLocaleString()} <span style={{ fontSize: "0.9rem", color: "var(--violet-400)" }}>words</span>
            </div>
            <div style={{ fontSize: "0.78rem", color: "var(--emerald-400)", marginTop: "4px" }}>
              Counted across all project chapters
            </div>
          </div>

          <div className="glass-card" style={{ padding: "20px" }}>
            <span style={{ fontSize: "0.85rem", color: "var(--text-secondary)" }}>Manuscript Completion</span>
            <div style={{ fontSize: "1.8rem", fontWeight: "800", color: "#ffffff", marginTop: "4px" }}>
              {overallProgress}%
            </div>
            <div style={{ fontSize: "0.78rem", color: "var(--cyan-400)", marginTop: "4px" }}>
              {chaptersMeetingMinimum} of {Object.keys(project.chapters).length} chapters meet academic minimum
            </div>
          </div>

          <div className="glass-card" style={{ padding: "20px" }}>
            <span style={{ fontSize: "0.85rem", color: "var(--text-secondary)" }}>Supervisor Status</span>
            <div style={{ fontSize: "1.8rem", fontWeight: "800", color: "#ffffff", marginTop: "4px" }}>
              {project.supervisorNotes.filter((n) => !n.resolved).length} Pending
            </div>
            <div style={{ fontSize: "0.78rem", color: "var(--amber-400)", marginTop: "4px" }}>
              Supervisor: {project.supervisor || "Not set"}
            </div>
          </div>

          <div className="glass-card" style={{ padding: "20px" }}>
            <span style={{ fontSize: "0.85rem", color: "var(--text-secondary)" }}>Target Submission Date</span>
            <div style={{ fontSize: "1.4rem", fontWeight: "800", color: "#ffffff", marginTop: "8px" }}>
              {project.targetDate}
            </div>
            <div style={{ fontSize: "0.78rem", color: "var(--text-muted)", marginTop: "4px" }}>
              Citation Style: {project.citationStyle}
            </div>
          </div>
        </div>

        <section className="glass-card" aria-labelledby="consistency-review-title" style={{ margin: "0 0 28px", padding: "22px" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: "12px", marginBottom: "8px" }}>
            <div>
              <h3 id="consistency-review-title" style={{ margin: 0, color: "#fff", fontSize: "1.1rem" }}>Cross-chapter review</h3>
              <p style={{ margin: "6px 0 0", color: "var(--text-muted)", fontSize: "0.84rem" }}>
                Review these links yourself and mark them complete. This checklist tracks your review; it does not automatically verify meaning.
              </p>
            </div>
            <span className="badge badge-violet">
              {CONSISTENCY_REVIEW_ITEMS.filter((item) => project.consistencyReview?.[item.id]).length} / {CONSISTENCY_REVIEW_ITEMS.length} reviewed
            </span>
          </div>
          <div style={{ display: "grid", gap: "10px", marginTop: "16px" }}>
            {CONSISTENCY_REVIEW_ITEMS.map((item) => {
              const reviewed = project.consistencyReview?.[item.id] === true;
              return (
                <div key={item.id} className="consistency-review-item" style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) auto auto", gap: "12px", alignItems: "center", padding: "12px", border: "1px solid rgba(148, 163, 184, 0.18)", borderRadius: "10px", background: "rgba(15, 23, 42, 0.45)" }}>
                  <div>
                    <strong style={{ color: "#fff", fontSize: "0.9rem" }}>{item.title}</strong>
                    <p style={{ margin: "4px 0 0", color: "var(--text-muted)", fontSize: "0.8rem" }}>{item.prompt}</p>
                  </div>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => { setCurrentChapter(item.chapters[0]); setActiveView("studio"); }}
                    aria-label={`Open Chapter ${item.chapters[0]} to review ${item.title.toLowerCase()}`}
                  >
                    Review Ch. {item.chapters.join(" & ")}
                  </button>
                  <label style={{ display: "flex", alignItems: "center", gap: "7px", color: reviewed ? "var(--emerald-400)" : "var(--text-secondary)", fontSize: "0.82rem", whiteSpace: "nowrap", cursor: "pointer" }}>
                    <input
                      type="checkbox"
                      checked={reviewed}
                      onChange={(event) => setProject((current) => ({
                        ...current,
                        consistencyReview: { ...(current.consistencyReview || {}), [item.id]: event.target.checked }
                      }))}
                      aria-label={`Mark ${item.title.toLowerCase()} as ${reviewed ? "not reviewed" : "reviewed"}`}
                    />
                    Reviewed
                  </label>
                </div>
              );
            })}
          </div>
        </section>

        {/* MAIN DASHBOARD CONTENT */}
        <div className="dashboard-overview-grid">
          {/* Active Project Hero Card */}
          <div className="project-hero-card">
            <div className="project-badge-row">
              <span className="badge badge-violet">{project.department}</span>
              <span className="badge badge-emerald">Final Year Thesis</span>
              <span className="badge badge-cyan">{project.citationStyle}</span>
            </div>

            <h2 className="project-title-large">{project.title}</h2>

            <div className="project-meta-row">
              <span>🏛️ {project.institution}</span>
              <span>👨‍🏫 {project.supervisor}</span>
              <span>📅 Updated today</span>
            </div>

            <div>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.88rem" }}>
                <span style={{ color: "var(--text-secondary)" }}>Overall Completion Progress</span>
                <span style={{ fontWeight: "700", color: "#ffffff" }}>{overallProgress}%</span>
              </div>
              <div className="progress-track">
                <div className="progress-fill" style={{ width: `${overallProgress}%` }}></div>
              </div>
            </div>

            {/* Chapter breakdown */}
            <h4 style={{ fontSize: "1.1rem", fontWeight: "700", color: "#ffffff", marginTop: "24px" }}>
              Chapter-by-Chapter Milestones
            </h4>

            <div className="chapters-progress-list">
              {Object.keys(project.chapters).map((num) => {
                const ch = project.chapters[num];
                const chapterWords = countChapterWords(`${ch.title || ""}\n${ch.content || ""}`);
                const meetsMinimum = chapterWords >= 600;
                return (
                  <div
                    key={num}
                    className="chapter-progress-row"
                    onClick={() => {
                      setCurrentChapter(Number(num));
                      setActiveView("studio");
                    }}
                  >
                    <div>
                      <div style={{ fontWeight: "600", color: "#ffffff", fontSize: "0.95rem" }}>
                        {ch.title}
                      </div>
                      <div style={{ fontSize: "0.8rem", color: "var(--text-muted)", marginTop: "2px" }}>
                        {chapterWords.toLocaleString()} words (~{Math.max(1, Math.round(chapterWords / 280))} pages) • {chapterWords >= 2000 ? "full chapter depth" : chapterWords >= 600 ? "drafted" : "needs drafting"}
                      </div>
                    </div>

                    <div style={{ display: "flex", alignItems: "center", gap: "14px" }}>
                      <span
                        className={`badge ${chapterWords >= 2000 ? "badge-emerald" : chapterWords >= 600 ? "badge-violet" : "badge-amber"}`}
                      >
                        {chapterWords >= 2000 ? `~${Math.round(chapterWords / 280)} pgs (Complete)` : chapterWords >= 600 ? `~${Math.round(chapterWords / 280)} pgs (Draft)` : "In progress"}
                      </span>
                      <button className="btn btn-ghost btn-sm" style={{ padding: "4px 8px" }}>
                        Edit →
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Sidebar: Supervisor Notes & Quick Actions */}
          <div style={{ display: "flex", flexDirection: "column", gap: "24px" }}>
            <div className="glass-card supervisor-card">
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <h3 style={{ fontSize: "1.1rem", fontWeight: "700", color: "#ffffff" }}>
                  Supervisor Notes
                </h3>
                <span className="badge badge-amber" style={{ background: "rgba(251, 191, 36, 0.15)", color: "var(--amber-400)", border: "1px solid rgba(251, 191, 36, 0.3)" }}>
                  {project.supervisorNotes.filter((n) => !n.resolved).length} Unresolved
                </span>
              </div>

              {project.supervisorNotes.map((note) => (
                <div key={note.id} className={`note-item ${note.resolved ? "resolved" : ""}`}>
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.78rem", color: "var(--text-muted)", marginBottom: "4px" }}>
                    <span>Chapter {note.chapter} Feedback</span>
                    <span>{note.date}</span>
                  </div>
                  <p style={{ fontSize: "0.88rem", color: "#e2e8f0", lineHeight: "1.5" }}>
                    &ldquo;{note.text}&rdquo;
                  </p>
                  <div style={{ marginTop: "8px", display: "flex", justifyContent: "flex-end" }}>
                    <span style={{ fontSize: "0.75rem", color: note.resolved ? "var(--emerald-400)" : "var(--amber-400)", fontWeight: "600" }}>
                      {note.resolved ? "✓ Correction Resolved" : "● Needs Revision"}
                    </span>
                  </div>
                </div>
              ))}

              <button
                className="btn btn-secondary btn-sm"
                style={{ width: "100%", marginTop: "8px" }}
                onClick={() => {
                  const text = prompt("Enter supervisor feedback note:");
                  if (text) {
                    const newNote = {
                      id: "sn_" + Date.now(),
                      chapter: currentChapter,
                      date: "Today",
                      text,
                      resolved: false
                    };
                    const updated = {
                      ...project,
                      supervisorNotes: [newNote, ...project.supervisorNotes]
                    };
                    persistProject(updated);
                  }
                }}
              >
                + Log New Supervisor Comment
              </button>
            </div>

            <div className="glass-card" style={{ padding: "24px" }}>
              <h4 style={{ fontSize: "1rem", fontWeight: "700", color: "#ffffff", marginBottom: "12px" }}>
                Quick Project Actions
              </h4>
              <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                <button className="btn btn-primary btn-sm" onClick={() => setActiveView("studio")}>
                  Open Chapter Studio
                </button>
                <button
                  className="btn btn-secondary btn-sm"
                  onClick={() => handleExportWord(3)}
                  style={{
                    border: "1px solid rgba(139, 92, 246, 0.5)",
                    background: "rgba(139, 92, 246, 0.14)",
                    color: "#f3e8ff",
                    fontWeight: "600",
                    textAlign: "left",
                    justifyContent: "flex-start"
                  }}
                  title="Download Chapters 1 to 3 Proposal for departmental defense"
                >
                  📄 Download Ch 1–3 Proposal (.docx)
                </button>
                <button
                  className="btn btn-secondary btn-sm"
                  onClick={() => handleExportWord()}
                  style={{ textAlign: "left", justifyContent: "flex-start" }}
                  title="Download Full 5-Chapter Project Manuscript"
                >
                  📚 Download Full Manuscript (.docx)
                </button>
                <button
                  className="btn btn-ghost btn-sm"
                  onClick={() => setIsExportModalOpen(true)}
                  style={{ textAlign: "left", justifyContent: "flex-start", border: "1px solid rgba(255, 255, 255, 0.1)" }}
                  title="Choose Proposal or Full Project in Word or PDF"
                >
                  🖨️ Export Options & PDF...
                </button>
                <button
                  className="btn btn-ghost btn-sm"
                  onClick={() => setIsNewProjectModalOpen(true)}
                >
                  + Create Another Project
                </button>
              </div>
            </div>
          </div>
        </div>
          </>
        )}
      </div>
    </main>
  );
}
