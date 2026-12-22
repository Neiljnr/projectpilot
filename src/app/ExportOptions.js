import React from "react";
import Modal from "./Modal";

export default function ExportOptions({
  setIsExportModalOpen,
  handleExportWord,
  handleExportPdf
}) {
  return (
    <Modal label="Export Options" className="modal-overlay" onClick={() => setIsExportModalOpen(false)}>
      <div
        className="modal-card"
        style={{
          maxWidth: "760px",
          padding: "28px",
          background: "linear-gradient(135deg, rgba(26, 20, 50, 0.98), rgba(15, 12, 35, 0.98))",
          border: "1px solid rgba(139, 92, 246, 0.4)",
          boxShadow: "0 25px 60px rgba(0, 0, 0, 0.8)"
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header" style={{ marginBottom: "20px" }}>
          <div>
            <span className="badge badge-cyan" style={{ marginBottom: "6px" }}>Submission Export</span>
            <h3 style={{ fontSize: "1.3rem", fontWeight: "700", color: "#ffffff", margin: 0 }}>
              Export Academic Manuscript
            </h3>
            <p style={{ fontSize: "0.85rem", color: "var(--text-muted)", margin: "4px 0 0" }}>
              Select the required academic submission stage for your institution
            </p>
          </div>
          <button className="btn btn-ghost btn-sm" onClick={() => setIsExportModalOpen(false)} style={{ fontSize: "1.1rem", padding: "4px 10px" }}>
            ✕
          </button>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))", gap: "18px", marginBottom: "20px" }}>
          {/* PRELIMINARY PAGES */}
          <div
            style={{
              padding: "20px",
              borderRadius: "var(--radius-sm)",
              background: "rgba(34, 211, 238, 0.06)",
              border: "1px solid rgba(34, 211, 238, 0.3)",
              display: "flex",
              flexDirection: "column",
              justifyContent: "space-between"
            }}
          >
            <div>
              <div style={{ marginBottom: "10px" }}>
                <span style={{
                  fontSize: "0.72rem",
                  fontWeight: "700",
                  textTransform: "uppercase",
                  letterSpacing: "0.06em",
                  padding: "3px 8px",
                  borderRadius: "4px",
                  background: "rgba(34, 211, 238, 0.14)",
                  color: "#a5f3fc"
                }}>
                  Front Matter
                </span>
              </div>
              <h4 style={{ fontSize: "1.1rem", fontWeight: "700", color: "#ffffff", marginBottom: "8px" }}>
                Preliminary Pages
              </h4>
              <p style={{ fontSize: "0.82rem", color: "var(--text-secondary)", lineHeight: "1.45", marginBottom: "12px" }}>
                Download the title page and available preliminary pages without including Chapters 1–3 or the main manuscript.
              </p>
              <ul style={{ fontSize: "0.76rem", color: "var(--text-muted)", paddingLeft: "16px", lineHeight: "1.65", margin: "0 0 18px 0" }}>
                <li>Title page</li>
                <li>Declaration & Certification</li>
                <li>Dedication & Acknowledgements</li>
                <li>Abstract and contents, when available</li>
                <li>Lists of tables and figures, when available</li>
              </ul>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
              <button
                className="btn btn-primary btn-sm"
                onClick={() => {
                  setIsExportModalOpen(false);
                  handleExportWord(null, { preliminaryOnly: true });
                }}
                style={{ width: "100%", justifyContent: "center" }}
              >
                Download Preliminary Pages (.docx)
              </button>
              <button
                className="btn btn-secondary btn-sm"
                onClick={() => {
                  setIsExportModalOpen(false);
                  handleExportPdf(null, { preliminaryOnly: true });
                }}
                style={{ width: "100%", justifyContent: "center" }}
              >
                Export Preliminary Pages PDF
              </button>
            </div>
          </div>

          {/* STAGE 1: CHAPTERS 1-3 PROPOSAL */}
          <div
            style={{
              padding: "20px",
              borderRadius: "var(--radius-sm)",
              background: "linear-gradient(135deg, rgba(139, 92, 246, 0.18), rgba(99, 102, 241, 0.08))",
              border: "1px solid rgba(139, 92, 246, 0.5)",
              display: "flex",
              flexDirection: "column",
              justifyContent: "space-between"
            }}
          >
            <div>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "10px" }}>
                <span
                  style={{
                    fontSize: "0.72rem",
                    fontWeight: "700",
                    textTransform: "uppercase",
                    letterSpacing: "0.06em",
                    padding: "3px 8px",
                    borderRadius: "4px",
                    background: "rgba(139, 92, 246, 0.35)",
                    color: "#f3e8ff"
                  }}
                >
                  Pre-Data Defense
                </span>
                <span style={{ fontSize: "0.82rem", color: "var(--violet-300)", fontWeight: "600" }}>
                  Chapters 1 – 3
                </span>
              </div>
              <h4 style={{ fontSize: "1.1rem", fontWeight: "700", color: "#ffffff", marginBottom: "8px" }}>
                Research Proposal
              </h4>
              <p style={{ fontSize: "0.82rem", color: "var(--text-secondary)", lineHeight: "1.45", marginBottom: "12px" }}>
                Required by most universities for Departmental Proposal Defense & supervisor sign-off before gathering empirical data (Chapters 4 & 5).
              </p>
              <ul style={{ fontSize: "0.76rem", color: "var(--text-muted)", paddingLeft: "16px", lineHeight: "1.65", margin: "0 0 18px 0" }}>
                <li>Proposal Title Page & Certification</li>
                <li>TOC & List of Tables/Figures (Ch 1–3)</li>
                <li>Chapter 1: Introduction</li>
                <li>Chapter 2: Literature Review</li>
                <li>Chapter 3: Research Methodology</li>
                <li>Complete References list (APA 7th)</li>
                <li>Appendices (Questionnaires / Instruments)</li>
              </ul>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
              <button
                className="btn btn-primary btn-sm"
                onClick={() => {
                  setIsExportModalOpen(false);
                  handleExportWord(3);
                }}
                style={{ width: "100%", justifyContent: "center" }}
              >
                📄 Download Proposal (.docx)
              </button>
              <button
                className="btn btn-secondary btn-sm"
                onClick={() => {
                  setIsExportModalOpen(false);
                  handleExportPdf(3);
                }}
                style={{ width: "100%", justifyContent: "center" }}
              >
                Export Proposal PDF
              </button>
            </div>
          </div>

          {/* STAGE 2: FULL 5-CHAPTER PROJECT */}
          <div
            style={{
              padding: "20px",
              borderRadius: "var(--radius-sm)",
              background: "rgba(255, 255, 255, 0.03)",
              border: "1px solid rgba(255, 255, 255, 0.1)",
              display: "flex",
              flexDirection: "column",
              justifyContent: "space-between"
            }}
          >
            <div>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "10px" }}>
                <span
                  style={{
                    fontSize: "0.72rem",
                    fontWeight: "700",
                    textTransform: "uppercase",
                    letterSpacing: "0.06em",
                    padding: "3px 8px",
                    borderRadius: "4px",
                    background: "rgba(255, 255, 255, 0.08)",
                    color: "var(--text-secondary)"
                  }}
                >
                  Final Defense
                </span>
                <span style={{ fontSize: "0.82rem", color: "var(--text-secondary)", fontWeight: "600" }}>
                  Chapters 1 – 5
                </span>
              </div>
              <h4 style={{ fontSize: "1.1rem", fontWeight: "700", color: "#ffffff", marginBottom: "8px" }}>
                Full Project Manuscript
              </h4>
              <p style={{ fontSize: "0.82rem", color: "var(--text-secondary)", lineHeight: "1.45", marginBottom: "12px" }}>
                Complete bound manuscript for final external defense, departmental archiving, and graduation clearance.
              </p>
              <ul style={{ fontSize: "0.76rem", color: "var(--text-muted)", paddingLeft: "16px", lineHeight: "1.65", margin: "0 0 18px 0" }}>
                <li>Full Degree Title Page & Certification</li>
                <li>Declaration, Dedication, Acknowledgements</li>
                <li>Complete Abstract (150–300 words)</li>
                <li>Full Table of Contents (Chapters 1–5)</li>
                <li>Chapter 4: Results & Data Analysis</li>
                <li>Chapter 5: Discussion & Recommendations</li>
                <li>References & Appendices</li>
              </ul>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
              <button
                className="btn btn-secondary btn-sm"
                onClick={() => {
                  setIsExportModalOpen(false);
                  handleExportWord();
                }}
                style={{ width: "100%", justifyContent: "center" }}
              >
                📚 Download Full Project (.docx)
              </button>
              <button
                className="btn btn-secondary btn-sm"
                onClick={() => {
                  setIsExportModalOpen(false);
                  handleExportPdf();
                }}
                style={{ width: "100%", justifyContent: "center" }}
              >
                Export Full PDF
              </button>
            </div>
          </div>
        </div>

        <div style={{ textAlign: "center", fontSize: "0.78rem", color: "var(--text-muted)" }}>
          All exports are formatted to Nigerian university specifications (A4, 1-inch margins, Times New Roman 12pt, 1.5 spacing, APA 7th).
        </div>
      </div>
    </Modal>
  );
}
