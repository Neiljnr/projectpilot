import { guides } from "../lib/guides";
import React from "react";

export default function Landing({
  setIsNewProjectModalOpen,
  navigateToLandingSection,
  setActiveView,
  handleExportWord
}) {
  return (
    <main>
      {/* HERO SECTION */}
      <section className="hero-section">
        <svg className="hero-ribbon" viewBox="0 0 1440 520" preserveAspectRatio="none" aria-hidden="true" focusable="false">
          <defs>
            <linearGradient id="hero-ribbon-gradient" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.05" />
              <stop offset="50%" stopColor="#3b82f6" stopOpacity="0.3" />
              <stop offset="100%" stopColor="#818cf8" stopOpacity="0.08" />
            </linearGradient>
          </defs>
          <path d="M-80 28 C 170 42, 148 344, 438 344 S 810 132, 1058 232 S 1310 430, 1520 438 L1520 500 C 1270 494, 1170 304, 1010 294 S 682 425, 414 405 S 128 115,-80 104 Z" fill="url(#hero-ribbon-gradient)" />
          <path d="M-70 68 C 176 78, 180 365, 456 365 S 820 150, 1070 254 S 1334 448, 1510 454" fill="none" stroke="#60a5fa" strokeOpacity="0.34" strokeWidth="2" />
        </svg>
        <div className="container hero-content">
          <div className="badge badge-violet">
            <span className="pulse-dot"></span>
            <span>Early prototype • Academic project workspace for Nigerian students</span>
          </div>

          <h1 className="hero-title">
            A clearer path from research topic to{" "}
            <span className="text-gradient-alt">project draft</span>.
          </h1>

          <p className="hero-subtitle">
            Plan, draft, and review your research project in one workspace, shaped by your department&apos;s guidance and the materials you provide. Review every AI draft with your supervisor before submission.
          </p>

          <div className="hero-cta-group">
            <button
              className="btn btn-primary btn-lg"
              onClick={() => setIsNewProjectModalOpen(true)}
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                <path d="M12 5v14M5 12h14" />
              </svg>
              <span>Start a project</span>
            </button>
            <button
              className="btn btn-secondary btn-lg"
              onClick={() => navigateToLandingSection("features")}
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                <polygon points="5 3 19 12 5 21 5 3"></polygon>
              </svg>
              <span>Explore the platform</span>
            </button>
          </div>

          <p className="hero-capability-line">Department-guided setup <span>·</span> Student-reviewed drafts <span>·</span> Supervisor feedback tracking</p>

          {/* INTERACTIVE MOCKUP SHOWCASE */}
          <div className="hero-mockup-wrapper">
            <div className="editor-window">
              <div className="window-header">
                <div className="window-dots">
                  <div className="dot dot-red"></div>
                  <div className="dot dot-yellow"></div>
                  <div className="dot dot-green"></div>
                </div>
                <div className="window-title">
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
                    <polyline points="14 2 14 8 20 8"></polyline>
                  </svg>
                  <span>ProjectPilot Studio • Chapter 1: Introduction</span>
                </div>
                <div className="window-stats">
                  <span><strong>2,480</strong> words</span>
                  <span>•</span>
                  <span style={{ color: "var(--emerald-400)" }}>Auto-saved 1m ago</span>
                </div>
              </div>

              <div style={{ padding: "32px", textAlign: "left", background: "#060b1b" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "16px" }}>
                  <span className="badge badge-cyan">Section 1.2 — Statement of the Problem</span>
                  <button
                    className="btn btn-primary btn-sm"
                    onClick={() => setActiveView("studio")}
                  >
                    Open Interactive Studio →
                  </button>
                </div>

                <p style={{ color: "#cbd5e1", fontSize: "0.98rem", lineHeight: "1.7", marginBottom: "16px" }}>
                  &ldquo;Despite massive financial investments by Nigerian deposit money banks in generative AI and automated decision support systems, empirical evidence regarding their contribution to operational risk reduction remains fragmented. High cyber-threat vulnerabilities, regulatory shifts under the Nigeria Data Protection Act (NDPA 2023), and telecommunication latency introduce significant friction in continuous financial intermediation...&rdquo;
                </p>

                <div style={{ background: "rgba(99, 102, 241, 0.12)", border: "1px solid rgba(139, 92, 246, 0.3)", borderRadius: "10px", padding: "14px 18px", display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: "10px" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                    <span style={{ fontSize: "1.2rem" }}>✨</span>
                    <span style={{ fontSize: "0.88rem", color: "var(--violet-300)" }}>
                      <strong>Illustrative example:</strong> Review each citation against an approved scholarly record and check the problem statement and objectives with your supervisor.
                    </span>
                  </div>
                  <span className="badge badge-violet">Example only</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* PILOT CAPABILITIES (NO UNVERIFIED USAGE CLAIMS) */}
      <section className="container">
        <div className="glass-card stats-bar">
          <div className="stat-item">
            <div className="stat-number">Plan</div>
            <div className="stat-label">Draft topics and review them with a supervisor</div>
          </div>
          <div className="stat-item">
            <div className="stat-number">Draft</div>
            <div className="stat-label">Write chapters using supplied project material</div>
          </div>
          <div className="stat-item">
            <div className="stat-number">Review</div>
            <div className="stat-label">Track supervisor feedback and chapter links</div>
          </div>
          <div className="stat-item">
            <div className="stat-number">Export</div>
            <div className="stat-label">Prepare Word or PDF drafts for review</div>
          </div>
        </div>
      </section>

      {/* 6 CORE FEATURES (PRD SCOPE) */}
      <section className="features-section" id="features">
        <div className="container">
          <div className="section-header">
            <div className="badge badge-violet">Early student pilot prototype</div>
            <h2 className="section-title">
              A guided workspace from <span className="text-gradient">topic planning</span> to <span className="text-gradient-alt">manuscript review</span>
            </h2>
            <p className="section-subtitle">
              Designed specifically around undergraduate and postgraduate project structures, supervisor feedback routines, and citation requirements.
            </p>
          </div>

          <div className="features-grid">
            {/* Feature 1 */}
            <div className="glass-card feature-card">
              <div className="feature-icon-box">💡</div>
              <h3 className="feature-title">AI Project Topic Assistant</h3>
              <p className="feature-desc">
                Generate draft topic options with problem statements, aims, objectives, and research questions from your department and interests. Suggestions are not confirmed as novel, approved, or feasible; review them with your supervisor.
              </p>
              <div className="feature-tag-list">
                <span className="feature-tag">Feasibility questions</span>
                <span className="feature-tag">Problem Statement</span>
                <span className="feature-tag">Supervisor review</span>
              </div>
            </div>

            {/* Feature 2 */}
            <div className="glass-card feature-card">
              <div className="feature-icon-box">✍️</div>
              <h3 className="feature-title">Chapter-by-Chapter Studio</h3>
              <p className="feature-desc">
                Draft and revise chapters using your department guideline, project documents, and previous chapters. Review each draft and include only research facts you can support.
              </p>
              <div className="feature-tag-list">
                <span className="feature-tag">5-Chapter Format</span>
                <span className="feature-tag">Live Autosave</span>
                <span className="feature-tag">Word Counter</span>
              </div>
            </div>

            {/* Feature 3 */}
            <div className="glass-card feature-card">
              <div className="feature-icon-box">📚</div>
              <h3 className="feature-title">Credible Source & Citation Manager</h3>
              <p className="feature-desc">
                Search OpenAlex for scholarly records, add relevant works to your reference list, and format references in supported styles. Check each record and confirm it supports the claim before citing it.
              </p>
              <div className="feature-tag-list">
                <span className="feature-tag">APA 7th</span>
                <span className="feature-tag">Harvard</span>
                <span className="feature-tag">Auto-Bibliography</span>
              </div>
            </div>

            {/* Feature 4 */}
            <div className="glass-card feature-card">
              <div className="feature-icon-box">🔬</div>
              <h3 className="feature-title">Chapter 3 Methodology Drafting</h3>
              <p className="feature-desc">
                Draft Chapter 3 and estimate sample size using Yamane or Cochran formulas. Treat the estimate as a planning aid and confirm the method with your supervisor.
              </p>
              <div className="feature-tag-list">
                <span className="feature-tag">Yamane & Cochran estimates</span>
                <span className="feature-tag">Assumptions saved with project</span>
              </div>
            </div>

            {/* Feature 5 */}
            <div className="glass-card feature-card">
              <div className="feature-icon-box">🛡️</div>
              <h3 className="feature-title">Cross-Chapter Review Checklist</h3>
              <p className="feature-desc">
                Review how your questions, methods, findings, and conclusions connect. The checklist tracks your own review and does not claim to judge meaning automatically.
              </p>
              <div className="feature-tag-list">
                <span className="feature-tag">Student-checked</span>
                <span className="feature-tag">Chapter links</span>
                <span className="feature-tag">Review tracking</span>
              </div>
            </div>

            {/* Feature 6 */}
            <div className="glass-card feature-card">
              <div className="feature-icon-box">📝</div>
              <h3 className="feature-title">Supervisor Revision & DOCX Export</h3>
              <p className="feature-desc">
                Log supervisor corrections by chapter, review each revision, and export an editable Word (.docx) or print-ready PDF draft. Check your department&apos;s required formatting before submission.
              </p>
              <div className="feature-tag-list">
                <span className="feature-tag">Feedback Tracker</span>
                <span className="feature-tag">Word .docx Export</span>
                <span className="feature-tag">Academic Preliminaries</span>
              </div>
            </div>
          </div>
          <p className="visual-plan-note" style={{ marginTop: "20px", textAlign: "center" }}>
            Today&apos;s prototype is student-first. University-wide project records, duplicate-topic checks across schools, and supervisor portals are future plans, not available pilot features.
          </p>
        </div>
      </section>

      {/* HOW IT WORKS */}
      <section className="how-section" id="how-it-works">
        <div className="container">
          <div className="section-header">
            <div className="badge badge-cyan">Structured 4-Step Process</div>
            <h2 className="section-title">How ProjectPilot Works</h2>
            <p className="section-subtitle">
              We turn an intimidating, multi-month research hurdle into a transparent step-by-step progression.
            </p>
          </div>

          <div className="steps-grid">
            <div className="step-card">
              <div className="step-number">01</div>
              <h4 className="step-title">Setup & Topic Ideation</h4>
              <p className="step-desc">
                Provide your university, department, degree level, and research interest. Review draft topic suggestions, objectives, and research questions with your supervisor.
              </p>
            </div>

            <div className="step-card">
              <div className="step-number">02</div>
              <h4 className="step-title">Generate Department Outline</h4>
              <p className="step-desc">
                Upload your department guideline to extract a draft outline, then review it against the approved structure. ProjectPilot also prepares editable front matter.
              </p>
            </div>

            <div className="step-card">
              <div className="step-number">03</div>
              <h4 className="step-title">Chapter-by-Chapter Drafting</h4>
              <p className="step-desc">
                Draft chapters from your project details and supplied sources. Add and check scholarly references before using them in your manuscript.
              </p>
            </div>

            <div className="step-card">
              <div className="step-number">04</div>
              <h4 className="step-title">Supervisor Review & Export</h4>
              <p className="step-desc">
                Log supervisor corrections, complete the cross-chapter review checklist, and export a formatted Word or PDF draft for supervisor review.
              </p>
            </div>
          </div>
        </div>
      </section>

      <section className="features-section" aria-labelledby="how-built-title">
        <div className="container">
          <div className="section-header">
            <div className="badge badge-violet">Clear about what the prototype does</div>
            <h2 id="how-built-title" className="section-title">What uses AI, data services, and direct checks?</h2>
          </div>
          <div className="features-grid">
            <article className="glass-card feature-card">
              <h3 className="feature-title">AI-assisted drafting</h3>
              <p className="feature-desc">Topic suggestions, outline extraction, chapter and abstract drafts, and supervisor-feedback revisions use Gemini when requested. Review outputs for accuracy and follow your institution&apos;s AI policy.</p>
            </article>
            <article className="glass-card feature-card">
              <h3 className="feature-title">Account storage and scholarly search</h3>
              <p className="feature-desc">Signed-in projects are stored in the connected Neon database. Scholarly searches query OpenAlex; students choose which results to add and check whether each source supports their claims.</p>
            </article>
            <article className="glass-card feature-card">
              <h3 className="feature-title">Calculations, formatting, and student review</h3>
              <p className="feature-desc">Yamane and Cochran estimates use deterministic formulas. Document extraction and export use application code. Students confirm the cross-chapter checklist and review every calculation and exported draft.</p>
            </article>
          </div>
        </div>
      </section>

      {/* ACADEMIC INTEGRITY BANNER */}
      <section className="integrity-section" id="academic-integrity">
        <div className="container">
          <div className="integrity-card">
            <div>
              <div className="badge badge-emerald" style={{ marginBottom: "16px" }}>
                Academic Ethics First
              </div>
              <h3 style={{ fontSize: "2rem", fontWeight: "800", color: "#ffffff", marginBottom: "16px", lineHeight: "1.25" }}>
                Committed to Research Rigor, Not Shortcut Plagiarism.
              </h3>
              <p style={{ color: "var(--text-secondary)", fontSize: "1rem", lineHeight: "1.7" }}>
                ProjectPilot is an early academic planning and drafting tool. AI-generated text and references can be wrong; review every claim and citation, follow your institution&apos;s AI policy, and confirm research decisions with your supervisor.
              </p>
            </div>

            <div className="integrity-points">
              <div className="integrity-point">
                <div className="point-icon">✓</div>
                <div>
                  <strong style={{ color: "#ffffff", display: "block" }}>Scholarly record search</strong>
                  <span style={{ color: "var(--text-secondary)", fontSize: "0.9rem" }}>
                    Search OpenAlex metadata and add references deliberately. A matching record does not confirm that a source supports a particular claim.
                  </span>
                </div>
              </div>

              <div className="integrity-point">
                <div className="point-icon">✓</div>
                <div>
                  <strong style={{ color: "#ffffff", display: "block" }}>Student review required</strong>
                  <span style={{ color: "var(--text-secondary)", fontSize: "0.9rem" }}>
                    AI may draft prose. Students must check it, make it their own, and disclose AI use as required by their institution.
                  </span>
                </div>
              </div>

              <div className="integrity-point">
                <div className="point-icon">✓</div>
                <div>
                  <strong style={{ color: "#ffffff", display: "block" }}>Department-guided, not a policy guarantee</strong>
                  <span style={{ color: "var(--text-secondary)", fontSize: "0.9rem" }}>
                    Uploaded department guidance can inform the outline and formatting. Confirm current requirements with your department.
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* CTA BANNER */}
      <section className="container">
        <div className="cta-banner">
          <h2 style={{ fontSize: "2.4rem", fontWeight: "800", color: "#ffffff", marginBottom: "16px" }}>
            Ready to Complete Your Final-Year Project with Confidence?
          </h2>
          <p style={{ color: "var(--text-secondary)", fontSize: "1.1rem", maxWidth: "640px", margin: "0 auto 30px" }}>
            Try the early prototype and help shape a student pilot with feedback on the complete project workflow.
          </p>
          <div style={{ display: "flex", gap: "16px", justifyContent: "center", flexWrap: "wrap" }}>
            <button
              className="btn btn-primary btn-lg"
              onClick={() => setIsNewProjectModalOpen(true)}
            >
              Create Your Project Now (Free)
            </button>
            <button
              className="btn btn-secondary btn-lg"
              onClick={() => setActiveView("dashboard")}
            >
                Open Student Dashboard
            </button>
          </div>
        </div>
      </section>

      {/* FOOTER */}
      <footer className="footer">
        <div className="container">
          <div className="footer-grid">
            <div className="footer-brand">
              <div className="logo-brand">
                <div className="logo-icon">
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#ffffff" strokeWidth="2.4">
                    <path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1-2.5-2.5Z"></path>
                    <path d="M6 6h10"></path>
                    <path d="M6 10h10"></path>
                  </svg>
                </div>
                <span>ProjectPilot</span>
              </div>
              <p>
                AI-powered academic research and dissertation companion for final-year university students across Nigeria and international institutions.
              </p>
            </div>

            <div className="footer-col">
              <h4>Product</h4>
              <ul className="footer-links">
                <li><button className="footer-link" onClick={() => setActiveView("studio")}>Chapter Studio</button></li>
                <li><button className="footer-link" onClick={() => setActiveView("dashboard")}>Student Dashboard</button></li>
                <li><button className="footer-link" onClick={() => setIsNewProjectModalOpen(true)}>Topic Generator</button></li>
                <li><button className="footer-link" onClick={() => handleExportWord(3)}>Download Ch 1–3 Proposal</button></li>
                <li><button className="footer-link" onClick={() => handleExportWord()}>Full Word .docx Export</button></li>
              </ul>
            </div>

            <div className="footer-col">
              <h4>Academic Guides</h4>
              <ul className="footer-links">
                {Object.entries(guides).map(([slug, guide]) => (
                  <li key={slug}><a className="footer-link" href={"/" + slug}>{guide.title}</a></li>
                ))}
              </ul>
            </div>

            <div className="footer-col">
              <h4>Integrity & Policies</h4>
              <ul className="footer-links">
                <li><span className="footer-link">Academic Integrity Policy</span></li>
                <li><span className="footer-link">NUC Project Guidelines</span></li>
                <li><span className="footer-link">Privacy & NDPA Compliance</span></li>
                <li><span className="footer-link">Supervisor Advisory Terms</span></li>
              </ul>
            </div>
          </div>

          <div className="footer-bottom">
            <div>© 2026 ProjectPilot Technologies Inc. All rights reserved.</div>
            <div>Built for Nigerian student project workflows.</div>
          </div>
        </div>
      </footer>
    </main>
  );
}
