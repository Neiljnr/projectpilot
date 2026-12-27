import React from "react";
import { countChapterWords } from "../lib/word-count";
import { parseBlocks } from "../lib/export-manuscript";
import { getSampleDedication, getSampleAcknowledgements, getSampleAbstract } from "../lib/nigerian-format";
import { formatReference } from "../lib/references";

export default function Studio({
  setActiveView,
  project,
  currentChapter,
  setCurrentChapter,
  handleExportWord,
  handleExportPdf,
  saveStatus,
  wordCount,
  estimatedTotalPages,
  setIsExportModalOpen,
  setSaveStatus,
  setProject,
  editorViewMode,
  setEditorViewMode,
  openVisualStudio,
  insertFormatting,
  handleCleanDraftFormatting,
  setPendingSupervisorDraft,
  persistProject,
  diagramCode,
  openDiagramStudioModal,
  handleRegenerateChapterFlowchart,
  handleDownloadDiagramSvg,
  setIsFlowchartCardVisible,
  isFlowchartCardVisible,
  MermaidDiagram,
  editorTextareaRef,
  editorText,
  handleEditorChange,
  pageProgressPercent,
  currentChapterFeedback,
  updateSupervisorFeedback,
  handleSupervisorFeedbackPaste,
  handleSupervisorImageFiles,
  currentFeedbackImages,
  supervisorFeedbackError,
  runAiAssist,
  isAiLoading,
  allowAiProcessing,
  pendingSupervisorDraft,
  hasUnappliedSupervisorFeedback,
  hasUnresolvedSupervisorNotes,
  refinementRequest,
  setRefinementRequest,
  setProjectType,
  setFindings,
  buildOutlineFromGuideline,
  isOutlineLoading,
  projectContext,
  methodologySampling,
  samplingEstimate,
  setFrontMatter,
  generateAbstract,
  isAbstractLoading,
  suggestRelatedSources,
  isSuggestingSources,
  relatedSourceError,
  relatedSourceResults,
  approvedReferences,
  addReference,
  searchSources,
  sourceQuery,
  setSourceQuery,
  isSearchingSources,
  sourceSearchError,
  sourceResults,
  removeReference,
  setAllowAiProcessing,
  elapsedSeconds,
  keysStatus,
  aiFeedback,
  applySupervisorDraft,
  setAiFeedback,
  visualPlan,
  generateImage,
  imageLoadingIndex,
  generatedImages
}) {
  return (
    <main className="workspace-container">
      {/* LEFT SIDEBAR: CHAPTERS & SUBSECTIONS */}
      <aside className="workspace-sidebar">
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "18px" }}>
          <span style={{ fontSize: "0.85rem", fontWeight: "700", textTransform: "uppercase", color: "var(--text-muted)", letterSpacing: "0.05em" }}>
            Chapters Outline
          </span>
          <button
            className="btn btn-ghost btn-sm"
            style={{ padding: "2px 6px", fontSize: "0.75rem" }}
            onClick={() => setActiveView("dashboard")}
          >
            Dashboard
          </button>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
          {Object.keys(project.chapters).map(Number).sort((a, b) => a - b).map((num) => {
            const ch = project.chapters[num];
            const isActive = currentChapter === num;
            return (
              <button
                key={num}
                onClick={() => setCurrentChapter(num)}
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  padding: "12px 14px",
                  borderRadius: "var(--radius-sm)",
                  background: isActive ? "rgba(99, 102, 241, 0.2)" : "rgba(255, 255, 255, 0.02)",
                  border: isActive
                    ? "1px solid rgba(139, 92, 246, 0.4)"
                    : "1px solid rgba(255, 255, 255, 0.05)",
                  color: isActive ? "#ffffff" : "var(--text-secondary)",
                  cursor: "pointer",
                  textAlign: "left",
                  transition: "all 0.2s ease"
                }}
              >
                <div>
                  <div style={{ fontWeight: "600", fontSize: "0.9rem" }}>
                    Chapter {num}
                  </div>
                  <div style={{ fontSize: "0.75rem", color: "var(--text-muted)" }}>
                    {ch?.title?.replace(/^Chapter (?:One|Two|Three|Four|Five|\\d+):?\\s*/i, "")}
                  </div>
                </div>
                <span
                  style={{
                    fontSize: "0.74rem",
                    padding: "2px 6px",
                    borderRadius: "4px",
                    background: "rgba(255, 255, 255, 0.08)",
                    color: "var(--text-secondary)"
                  }}
                >
                  {(() => {
                    const chWords = countChapterWords(`${ch?.title || ""}\n${ch?.content || ""}`);
                    const chPages = Math.max(1, Math.round(chWords / 280));
                    return chWords >= 2000
                      ? `✓ ~${chPages} pgs`
                      : chWords > 0
                      ? `~${chPages} pgs`
                      : "Empty";
                  })()}
                </span>
              </button>
            );
          })}
        </div>

        <div style={{ marginTop: "24px" }}>
          <span style={{ fontSize: "0.8rem", fontWeight: "700", textTransform: "uppercase", color: "var(--text-muted)", letterSpacing: "0.05em", display: "block", marginBottom: "10px" }}>
            Chapter {currentChapter} Sections
          </span>
          <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
            {project.chapters[currentChapter]?.subsections?.map((sub, i) => (
              <div
                key={i}
                style={{
                  fontSize: "0.8rem",
                  color: "var(--text-secondary)",
                  padding: "6px 10px",
                  borderRadius: "4px",
                  background: "rgba(255, 255, 255, 0.02)",
                  borderLeft: "2px solid var(--violet-500)"
                }}
              >
                {sub}
              </div>
            ))}
            {!project.chapters[currentChapter]?.subsections?.length && (
              <p style={{ fontSize: "0.78rem", color: "var(--text-muted)", lineHeight: "1.5" }}>
                Chapter headings will follow your uploaded department guideline.
              </p>
            )}
          </div>
        </div>

        {/* PROPOSAL DEFENSE STATUS & EXPORT CARD */}
        <div
          style={{
            marginTop: "24px",
            padding: "14px",
            borderRadius: "var(--radius-sm)",
            background: "linear-gradient(135deg, rgba(139, 92, 246, 0.16), rgba(99, 102, 241, 0.08))",
            border: "1px solid rgba(139, 92, 246, 0.35)"
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "6px" }}>
            <span style={{ fontSize: "1.05rem" }}>🎓</span>
            <span style={{ fontSize: "0.85rem", fontWeight: "700", color: "#f3e8ff" }}>
              Chapters 1–3 Proposal
            </span>
          </div>
          <p style={{ fontSize: "0.75rem", color: "var(--violet-200)", lineHeight: "1.4", margin: "0 0 10px 0" }}>
            Universities require Chapters 1–3 approved for proposal defense before data gathering (Chapters 4 & 5).
          </p>
          <div style={{ display: "flex", gap: "6px" }}>
            <button
              className="btn btn-secondary btn-sm"
              onClick={() => handleExportWord(3)}
              style={{
                flex: 1,
                fontSize: "0.76rem",
                padding: "6px 8px",
                background: "rgba(139, 92, 246, 0.25)",
                border: "1px solid rgba(139, 92, 246, 0.6)",
                color: "#ffffff"
              }}
              title="Download Chapters 1 to 3 Word Document"
            >
              📄 Word (.docx)
            </button>
            <button
              className="btn btn-ghost btn-sm"
              onClick={() => handleExportPdf(3)}
              style={{
                fontSize: "0.76rem",
                padding: "6px 8px",
                border: "1px solid rgba(255, 255, 255, 0.15)"
              }}
              title="Export Proposal PDF"
            >
              PDF
            </button>
          </div>
        </div>
      </aside>

      {/* CENTER: EDITING CANVAS */}
      <section className="workspace-editor-area">
        {/* Toolbar */}
        <div className="editor-toolbar">
          <div className="editor-toolbar-info" style={{ display: "flex", alignItems: "center", gap: "14px" }}>
            <span className="badge badge-violet">{project.chapters[currentChapter]?.title}</span>
            <span style={{ fontSize: "0.82rem", color: "var(--text-muted)" }}>
              {saveStatus}
            </span>
            <select
              className="studio-mobile-chapter-select"
              aria-label="Select chapter"
              value={currentChapter}
              onChange={(event) => setCurrentChapter(Number(event.target.value))}
            >
              {Object.keys(project.chapters).map(Number).sort((a, b) => a - b).map((chapterNumber) => (
                <option key={chapterNumber} value={chapterNumber}>Chapter {chapterNumber}</option>
              ))}
            </select>
          </div>

          <div className="editor-toolbar-actions" style={{ display: "flex", alignItems: "center", gap: "10px" }}>
            <span style={{ fontSize: "0.83rem", color: "var(--text-secondary)", display: "flex", alignItems: "center", gap: "8px" }}>
              <span><strong>{wordCount.toLocaleString()}</strong> words (~{Math.max(1, Math.round(wordCount / 280))} pgs)</span>
              <span style={{ color: "var(--text-muted)" }}>•</span>
              <span style={{ color: "var(--violet-300)", fontWeight: "600" }}>Project: ~{estimatedTotalPages} / 70+ pgs</span>
            </span>
            <button
              className="btn btn-secondary btn-sm"
              onClick={() => handleExportWord(3)}
              style={{
                border: "1px solid rgba(139, 92, 246, 0.6)",
                background: "rgba(139, 92, 246, 0.16)",
                color: "#f3e8ff",
                fontWeight: "600",
                display: "flex",
                alignItems: "center",
                gap: "6px"
              }}
              title="Download Chapters 1 to 3 Research Proposal for defense"
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
                <polyline points="14 2 14 8 20 8"></polyline>
              </svg>
              <span>Export Ch 1–3 (Proposal)</span>
            </button>
            <button className="btn btn-secondary btn-sm" onClick={() => handleExportWord()} title="Export Full 5-Chapter Manuscript">
              Export Full DOCX
            </button>
            <button className="btn btn-secondary btn-sm" onClick={() => setIsExportModalOpen(true)} title="More export options (PDF, Proposal vs Full)">
              Export Options...
            </button>
            <button
              className="btn btn-primary btn-sm"
              onClick={() => {
                setSaveStatus("Saving changes...");
                setProject({ ...project });
              }}
            >
              Save Draft
            </button>
          </div>
        </div>

        {/* WORD-FRIENDLY FORMATTING RIBBON */}
        <div className="word-ribbon">
          <div className="ribbon-group">
            <button
              className={`ribbon-btn ${editorViewMode === "editor" ? "active" : ""}`}
              onClick={() => setEditorViewMode("editor")}
              title="Edit draft text"
            >
              <span>📝</span> Draft Editor
            </button>
            <button
              className={`ribbon-btn ${editorViewMode === "preview" ? "active" : ""}`}
              onClick={() => setEditorViewMode("preview")}
              title="Live formatted Word-style manuscript preview"
            >
              <span>👁️</span> Word Preview
            </button>
          </div>

          <div className="ribbon-group">
            <button
              className="ribbon-btn ribbon-btn-primary"
              onClick={() => openVisualStudio("table")}
              title="Describe, generate, edit, download, or insert a project table"
            >
              <span>⊞</span> <strong>Tables & Diagrams</strong>
            </button>
            <button
              className="ribbon-btn"
              onClick={() => openVisualStudio("flowchart")}
              title="Describe, generate, edit, download, or insert an academic flowchart"
            >
              <span>📊</span> <strong>Generate Flowchart</strong>
            </button>
          </div>

          <div className="ribbon-group">
            <button className="ribbon-btn" onClick={() => insertFormatting("bold")} title="Bold (**text**)">
              <strong>B</strong>
            </button>
            <button className="ribbon-btn" onClick={() => insertFormatting("italic")} title="Italic (*text*)">
              <em>I</em>
            </button>
            <button className="ribbon-btn" onClick={() => insertFormatting("h2")} title="Insert Section Heading">
              H2
            </button>
            <button className="ribbon-btn" onClick={() => insertFormatting("h3")} title="Insert Subsection Heading">
              H3
            </button>
            <button className="ribbon-btn" onClick={() => insertFormatting("bullet")} title="Bullet List">
              • List
            </button>
            <button className="ribbon-btn" onClick={() => insertFormatting("numbered")} title="Numbered List">
              1. List
            </button>
            <button className="ribbon-btn" onClick={() => insertFormatting("quote")} title="Blockquote">
              ❝ Quote
            </button>
            <button
              className="ribbon-btn"
              onClick={handleCleanDraftFormatting}
              title="Remove all markdown signs (**, ##, <br/>) and standardize academic formatting"
              style={{ color: "#38bdf8", border: "1px solid rgba(56, 189, 248, 0.3)", marginLeft: "4px" }}
            >
              <span>✨</span> Clean Formatting
            </button>
          </div>
        </div>

        {/* Content Area: Editor or Word Preview */}
        <div className="editor-content-box">
          {editorViewMode === "editor" ? (
            <>
              <input
                className="editor-title-input"
                value={project.chapters[currentChapter]?.title || ""}
                onChange={(e) => {
                  setPendingSupervisorDraft(null);
                  const updatedChapters = {
                    ...project.chapters,
                    [currentChapter]: {
                      ...project.chapters[currentChapter],
                      title: e.target.value
                    }
                  };
                  const updatedProject = { ...project, chapters: updatedChapters };
                  persistProject(updatedProject);
                }}
              />

              {/* PROMINENT VISUAL FLOWCHART CARD IN DRAFT EDITOR */}
              {diagramCode ? (
                <div className="studio-flowchart-card">
                  <div className="studio-flowchart-header">
                    <div className="studio-flowchart-title">
                      <span style={{ fontSize: "1.2rem" }}>📊</span>
                      <div>
                        <h4>Figure {currentChapter}.1: Methodological & Conceptual Framework Flowchart</h4>
                        <span style={{ fontSize: "0.75rem", color: "var(--text-muted)" }}>
                          Live visual rendering • Embedded in Chapter {currentChapter} manuscript
                        </span>
                      </div>
                      <span className="studio-flowchart-badge">Active Visual</span>
                    </div>
                    <div className="studio-flowchart-actions">
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => openDiagramStudioModal(diagramCode, `Figure ${currentChapter}.1: Methodological Framework`)}
                        title="Edit flowchart nodes, text, and structure in Diagram Studio"
                      >
                        ✏️ Edit Diagram
                      </button>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={handleRegenerateChapterFlowchart}
                        title="Regenerate or reset to standard university chapter framework"
                      >
                        🔄 Reset
                      </button>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={handleDownloadDiagramSvg}
                        title="Download high-resolution SVG of this flowchart"
                      >
                        💾 Download SVG
                      </button>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={() => setIsFlowchartCardVisible(!isFlowchartCardVisible)}
                        title={isFlowchartCardVisible ? "Collapse diagram preview" : "Expand diagram preview"}
                      >
                        {isFlowchartCardVisible ? "▲ Collapse" : "▼ Expand"}
                      </button>
                    </div>
                  </div>

                  {isFlowchartCardVisible && (
                    <>
                      <div className="studio-flowchart-body">
                        <MermaidDiagram code={diagramCode} id={`active-ch${currentChapter}`} />
                      </div>
                      <div className="studio-flowchart-caption">
                        *Figure {currentChapter}.1: Methodological Framework, Variable Interaction & System Architecture.*
                      </div>
                    </>
                  )}
                </div>
              ) : (
                <div className="studio-flowchart-empty-card">
                  <div className="studio-flowchart-empty-info">
                    <span className="studio-flowchart-empty-icon">📊</span>
                    <div>
                      <strong style={{ color: "#ffffff", fontSize: "0.95rem" }}>
                        No Flowchart Embedded in Chapter {currentChapter}
                      </strong>
                      <p style={{ margin: "2px 0 0", fontSize: "0.82rem", color: "var(--text-muted)" }}>
                        Academic dissertations require a visual framework (Conceptual, Design, or Data Flow).
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={handleRegenerateChapterFlowchart}
                    style={{ whiteSpace: "nowrap" }}
                  >
                    + Generate Chapter {currentChapter} Flowchart
                  </button>
                </div>
              )}

              <textarea
                ref={editorTextareaRef}
                className="editor-textarea"
                value={editorText}
                onChange={handleEditorChange}
                placeholder="Draft your chapter here. Use the Insert Table and Draw Diagram tools above to add academic visuals directly into your manuscript..."
              />
              <div className={`word-count-status ${wordCount >= 1800 ? "meets-minimum" : ""}`} aria-live="polite" style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span>
                  {wordCount >= 1800
                    ? `✓ Chapter Drafted (${wordCount.toLocaleString()} words, ~${Math.round(wordCount / 280)} pages)`
                    : wordCount >= 600
                    ? `✓ Chapter Drafted (${wordCount.toLocaleString()} words, ~${Math.round(wordCount / 280)} pgs). Review it and expand sections that need more detail.`
                    : `${wordCount.toLocaleString()} words (~${Math.max(1, Math.round(wordCount / 280))} pages) • Aim for 1,800–2,400 focused words per chapter.`}
                </span>
                <span style={{ fontSize: "0.8rem", color: "var(--violet-300)", fontWeight: "600" }}>
                  Manuscript: ~{estimatedTotalPages} / 70+ pgs target
                </span>
              </div>
            </>
          ) : (
            <>
              <div className="word-preview-toolbar" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "16px" }}>
                <div style={{ fontSize: "0.85rem", color: "var(--violet-300)", display: "flex", alignItems: "center", gap: "6px" }}>
                  <span>👁️</span> <strong>Word Manuscript Preview (APA 7th Format)</strong> • Chapter {currentChapter}
                </div>
                <button className="btn btn-secondary btn-sm" onClick={() => setEditorViewMode("editor")}>
                  ✏️ Edit Draft
                </button>
              </div>

              <div className="word-manuscript-paper">
                <h1>{project.chapters[currentChapter]?.title || `Chapter ${currentChapter}`}</h1>
                {parseBlocks(editorText).map((block, idx) => {
                  if (block.type === "heading") {
                    return <h2 key={idx}>{block.text}</h2>;
                  }
                  if (block.type === "table") {
                    return (
                      <div key={idx} className="apa-preview-table-wrap">
                        {block.caption && <div className="apa-table-caption"><em>{block.caption}</em></div>}
                        <table className="apa-preview-table">
                          <thead>
                            <tr>
                              {block.headers.map((h, i) => (
                                <th key={i}>{h}</th>
                              ))}
                            </tr>
                          </thead>
                          <tbody>
                            {block.rows.map((row, rIdx) => (
                              <tr key={rIdx}>
                                {row.map((cell, cIdx) => (
                                  <td key={cIdx}>{cell}</td>
                                ))}
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    );
                  }
                  if (block.type === "diagram") {
                    return (
                      <div key={idx} className="diagram-preview-card">
                        <MermaidDiagram code={block.code} id={`ch${currentChapter}-b${idx}`} />
                        {block.caption && <div className="diagram-figure-caption">{block.caption}</div>}
                      </div>
                    );
                  }
                  if (block.type === "list") {
                    return <p key={idx} className="list">{block.text}</p>;
                  }
                  return <p key={idx} className="paragraph">{block.text}</p>;
                })}
              </div>
            </>
          )}
        </div>
      </section>

      {/* RIGHT SIDEBAR: AI ACADEMIC ASSISTANT */}
      <aside className="workspace-ai-panel">
        <div>
          <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "4px" }}>
            <span style={{ fontSize: "1.1rem" }}>🏛️</span>
            <h3 style={{ fontSize: "1rem", fontWeight: "700", color: "#ffffff" }}>
              Full-Blown Chapter Author
            </h3>
          </div>
          <p style={{ fontSize: "0.82rem", color: "var(--text-muted)", lineHeight: "1.4" }}>
            Authors complete, focused academic chapter drafts (about 1,800–2,400 words), written without outlines or placeholders.
          </p>

          <div style={{ padding: "10px 12px", background: "rgba(139, 92, 246, 0.12)", border: "1px solid rgba(139, 92, 246, 0.25)", borderRadius: "8px", marginTop: "10px", marginBottom: "12px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: "0.78rem" }}>
              <span style={{ fontWeight: "700", color: "var(--violet-200)" }}>🎯 70+ Page Goal</span>
              <span style={{ color: estimatedTotalPages >= 70 ? "var(--emerald-400)" : "var(--violet-300)", fontWeight: "700" }}>
                ~{estimatedTotalPages} / 70+ pgs ({pageProgressPercent}%)
              </span>
            </div>
            <div style={{ width: "100%", height: "4px", background: "rgba(255, 255, 255, 0.1)", borderRadius: "2px", marginTop: "6px", overflow: "hidden" }}>
              <div style={{ width: `${pageProgressPercent}%`, height: "100%", background: "linear-gradient(90deg, var(--violet-500), var(--emerald-400))", borderRadius: "2px" }} />
            </div>
          </div>
        </div>

        <div className="ai-card supervisor-feedback-card">
          <h4>Supervisor feedback for Chapter {currentChapter}</h4>
          <p className="visual-plan-note">
            Paste written corrections or paste/upload screenshots of marked-up pages. Gemini will use this feedback to revise the current draft. The original stays unchanged until you approve the preview.
          </p>
          <textarea
            className="refinement-input"
            rows="4"
            value={currentChapterFeedback.text || ""}
            maxLength={10000}
            onChange={(event) => updateSupervisorFeedback({ text: event.target.value })}
            onPaste={handleSupervisorFeedbackPaste}
            placeholder="Paste supervisor comments and corrections here. You can also paste an image into this box."
            aria-label={`Supervisor feedback for Chapter ${currentChapter}`}
          />
          <label className="form-label" htmlFor={`supervisor-feedback-images-${currentChapter}`}>
            Attach feedback images (PNG, JPEG, or WebP; up to 3)
          </label>
          <input
            id={`supervisor-feedback-images-${currentChapter}`}
            className="form-input file-input"
            type="file"
            accept="image/png,image/jpeg,image/webp"
            multiple
            onChange={(event) => {
              handleSupervisorImageFiles(event.target.files);
              event.target.value = "";
            }}
          />
          {currentFeedbackImages.length > 0 && (
            <div style={{ display: "grid", gap: "8px", marginTop: "10px" }}>
              {currentFeedbackImages.map((image, index) => (
                <div key={`${image.name}-${index}`} style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                  <img
                    src={image.data}
                    alt={`Supervisor feedback ${index + 1}`}
                    style={{ width: "64px", height: "64px", objectFit: "cover", borderRadius: "6px" }}
                  />
                  <span style={{ flex: 1, fontSize: "0.78rem", color: "var(--text-muted)", overflowWrap: "anywhere" }}>
                    {image.name}
                  </span>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    aria-label={`Remove ${image.name}`}
                    onClick={() => updateSupervisorFeedback({
                      images: currentFeedbackImages.filter((_, imageIndex) => imageIndex !== index)
                    })}
                  >
                    Remove
                  </button>
                </div>
              ))}
            </div>
          )}
          {supervisorFeedbackError && <p className="form-error" role="alert">{supervisorFeedbackError}</p>}
          {currentChapterFeedback.applied && (
            <p className="visual-plan-note">These corrections were used in the accepted Chapter {currentChapter} revision.</p>
          )}
          {project.chapters[currentChapter]?.supervisorRevision?.feedbackBreakdown?.length > 0 && (
            <div style={{ marginTop: "12px" }}>
              <strong style={{ display: "block", color: "var(--violet-200)", fontSize: "0.82rem", marginBottom: "8px" }}>
                Last accepted revision breakdown ({project.chapters[currentChapter].supervisorRevision.date})
              </strong>
              <div style={{ display: "grid", gap: "8px" }}>
                {project.chapters[currentChapter].supervisorRevision.feedbackBreakdown.map((item, index) => (
                  <div key={`${item.sourceId}-${index}`} className="note-item">
                    <strong style={{ display: "block", color: "#ffffff", fontSize: "0.8rem" }}>
                      {item.status === "addressed" ? "Addressed" : item.status === "partially_addressed" ? "Partially addressed" : "Needs clarification"}
                      {item.source ? ` · ${item.source}` : ""}
                    </strong>
                    <p style={{ margin: "6px 0 0", color: "var(--text-secondary)", fontSize: "0.78rem" }}>
                      Feedback: {item.correction}
                    </p>
                    <p style={{ margin: "4px 0 0", color: "#e2e8f0", fontSize: "0.78rem" }}>
                      Change made: {item.action}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}
          <button
            type="button"
            className="ai-tool-button"
            onClick={() => runAiAssist("supervisor-rewrite")}
            disabled={
              isAiLoading ||
              !editorText.trim() ||
              !allowAiProcessing ||
              pendingSupervisorDraft?.chapter === currentChapter ||
              (!hasUnappliedSupervisorFeedback && !hasUnresolvedSupervisorNotes)
            }
          >
            {isAiLoading ? "Revising from supervisor feedback..." : `Revise Chapter ${currentChapter} with Feedback`}
          </button>
          {!allowAiProcessing && (
            <p className="visual-plan-note">Confirm Gemini processing in Project documents before requesting a revision.</p>
          )}
        </div>

        {/* Tool Action Buttons */}
        <div className="ai-tool-grid">
          <button
            className="ai-tool-button ai-generate-button"
            onClick={() => runAiAssist("generate")}
            disabled={isAiLoading || pendingSupervisorDraft?.chapter === currentChapter}
            style={{ background: "linear-gradient(135deg, #7c3aed, #4f46e5)", padding: "12px", fontSize: "0.92rem", fontWeight: "700" }}
          >
            <span>✍️</span> {isAiLoading ? "Writing full chapter..." : `Write Full Chapter ${currentChapter} (about 1,800–2,400 words)`}
          </button>

          <button
            className="ai-tool-button"
            onClick={() => runAiAssist("expand")}
            disabled={isAiLoading || !editorText.trim() || pendingSupervisorDraft?.chapter === currentChapter}
            style={{ border: "1px solid rgba(16, 185, 129, 0.4)", background: "rgba(16, 185, 129, 0.12)", color: "#ffffff", fontWeight: "600" }}
          >
            <span>🚀</span> Expand & Deepen Chapter (Add Pages & Depth)
          </button>

          <textarea
            className="refinement-input"
            rows="2"
            value={refinementRequest}
            onChange={(e) => setRefinementRequest(e.target.value)}
            placeholder="Optional instructions: e.g. deepen theoretical framework, add empirical data table..."
            aria-label="Chapter custom instructions"
          />
          <button
            className="ai-tool-button"
            onClick={() => runAiAssist("refine")}
            disabled={isAiLoading || !editorText.trim() || !refinementRequest.trim() || pendingSupervisorDraft?.chapter === currentChapter}
          >
            <span>✨</span> Apply Custom Instructions
          </button>
        </div>

        {project.topicPlan?.title && (
          <div className="ai-card">
            <h4>Working topic plan</h4>
                <p className="visual-plan-note">Draft topic suggestions are not evidence of approval or novelty. Edit them to reflect your department and supervisor&apos;s guidance; changes save with the project.</p>
                <label className="form-label" htmlFor="topic-plan-status">Supervisor topic status (your record)</label>
                <select id="topic-plan-status" className="form-select" value={project.topicPlan.supervisorApproval || "not_confirmed"} onChange={(event) => setProject((current) => ({ ...current, topicPlan: { ...current.topicPlan, supervisorApproval: event.target.value } }))}>
                  <option value="not_confirmed">Not discussed / not confirmed</option>
                  <option value="under_review">Discussed; awaiting decision</option>
                  <option value="approved">I recorded this as approved</option>
                </select>
                <p className="visual-plan-note">This status is entered by you and is not verified by ProjectPilot.</p>
            <label className="form-label" htmlFor="topic-plan-problem">Problem to investigate</label>
            <textarea id="topic-plan-problem" className="refinement-input" rows="3" value={project.topicPlan.problemStatement || ""} onChange={(event) => setProject((current) => ({ ...current, topicPlan: { ...current.topicPlan, problemStatement: event.target.value } }))} />
            <label className="form-label" htmlFor="topic-plan-aim">Research aim</label>
            <textarea id="topic-plan-aim" className="refinement-input" rows="2" value={project.topicPlan.aim || ""} onChange={(event) => setProject((current) => ({ ...current, topicPlan: { ...current.topicPlan, aim: event.target.value } }))} />
            <label className="form-label" htmlFor="topic-plan-objectives">Objectives (one per line)</label>
            <textarea id="topic-plan-objectives" className="refinement-input" rows="4" value={(project.topicPlan.objectives || []).join("\n")} onChange={(event) => setProject((current) => ({ ...current, topicPlan: { ...current.topicPlan, objectives: event.target.value.split(/\r?\n/).map((item) => item.trim()).filter(Boolean).slice(0, 5) } }))} />
            <label className="form-label" htmlFor="topic-plan-questions">Research questions (one per line)</label>
            <textarea id="topic-plan-questions" className="refinement-input" rows="4" value={(project.topicPlan.researchQuestions || []).join("\n")} onChange={(event) => setProject((current) => ({ ...current, topicPlan: { ...current.topicPlan, researchQuestions: event.target.value.split(/\r?\n/).map((item) => item.trim()).filter(Boolean).slice(0, 5) } }))} />
          </div>
        )}

        <div className="ai-card">
          <h4>Project type and findings</h4>
          <select
            className="form-select"
            value={project.projectType || "empirical"}
            onChange={(e) => setProjectType(e.target.value)}
            aria-label="Project type"
          >
            <option value="empirical">Empirical (data collected and analysed)</option>
            <option value="non-empirical">Non-empirical (design, review, theoretical)</option>
          </select>
          <textarea
            className="refinement-input"
            rows="4"
            value={project.findings || ""}
            onChange={(e) => setFindings(e.target.value)}
            placeholder={
              (project.projectType || "empirical") === "empirical"
                ? "Paste findings you actually collected or analyzed, such as participant counts, survey results, or statistical tests. If you have not collected results yet, leave this blank."
                : "Paste actual system outputs, performance metrics, benchmark results, or test cases. Leave this blank if testing has not been completed."
            }
          />
          <p className="visual-plan-note" style={{ color: "var(--violet-200)", lineHeight: "1.4" }}>
            💡 Only include results you actually collected or analyzed. When results are missing, ProjectPilot should describe the planned method without presenting invented data as real findings.
          </p>
          <button className="btn btn-secondary btn-sm" onClick={buildOutlineFromGuideline} disabled={isOutlineLoading || !projectContext}>
            {isOutlineLoading
              ? "Reading project documents..."
              : projectContext?.guidelineProvided === false
                ? "Build outline from project materials"
                : "Build outline from guideline"}
          </button>
        </div>

        <div className="ai-card">
          <h4>Chapter 3 sample-size estimator</h4>
          <p className="visual-plan-note">
            Yamane uses n = N / (1 + N e²). Cochran uses Z²p(1−p) / e² with a finite-population correction. Estimates assume the selected method fits your study; confirm the method, sampling design, and assumptions with your department or supervisor.
          </p>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))", gap: "12px", marginTop: "12px" }}>
            <label className="form-label" htmlFor="sampling-method">
              Formula
              <select
                id="sampling-method"
                className="form-select"
                value={methodologySampling.method}
                onChange={(event) => setProject((current) => ({ ...current, methodologySampling: { ...methodologySampling, method: event.target.value } }))}
              >
                <option value="yamane">Yamane (finite population)</option>
                <option value="cochran">Cochran (finite population)</option>
              </select>
            </label>
            <label className="form-label" htmlFor="sampling-population">
              Population size
              <input
                id="sampling-population"
                className="form-input"
                type="number"
                min="1"
                max="1000000000"
                step="1"
                inputMode="numeric"
                value={methodologySampling.population}
                onChange={(event) => setProject((current) => ({ ...current, methodologySampling: { ...methodologySampling, population: event.target.value } }))}
                placeholder="e.g. 1200"
              />
            </label>
            <label className="form-label" htmlFor="sampling-margin-error">
              Margin of error (%)
              <input
                id="sampling-margin-error"
                className="form-input"
                type="number"
                min="1"
                max="20"
                step="0.5"
                inputMode="decimal"
                value={methodologySampling.marginError}
                onChange={(event) => setProject((current) => ({ ...current, methodologySampling: { ...methodologySampling, marginError: event.target.value } }))}
              />
            </label>
            {methodologySampling.method === "cochran" && (
              <>
                <label className="form-label" htmlFor="sampling-confidence">
                  Confidence level
                  <select
                    id="sampling-confidence"
                    className="form-select"
                    value={methodologySampling.confidence}
                    onChange={(event) => setProject((current) => ({ ...current, methodologySampling: { ...methodologySampling, confidence: event.target.value } }))}
                  >
                    <option value="90">90%</option>
                    <option value="95">95%</option>
                    <option value="99">99%</option>
                  </select>
                </label>
                <label className="form-label" htmlFor="sampling-proportion">
                  Estimated proportion (%)
                  <input
                    id="sampling-proportion"
                    className="form-input"
                    type="number"
                    min="1"
                    max="99"
                    step="1"
                    inputMode="numeric"
                    value={methodologySampling.proportion}
                    onChange={(event) => setProject((current) => ({ ...current, methodologySampling: { ...methodologySampling, proportion: event.target.value } }))}
                  />
                </label>
              </>
            )}
            <label className="form-label" htmlFor="sampling-response-rate">
              Expected response rate (%)
              <input
                id="sampling-response-rate"
                className="form-input"
                type="number"
                min="1"
                max="100"
                step="1"
                inputMode="numeric"
                value={methodologySampling.responseRate}
                onChange={(event) => setProject((current) => ({ ...current, methodologySampling: { ...methodologySampling, responseRate: event.target.value } }))}
              />
            </label>
          </div>
          {samplingEstimate ? (
            <div role="status" style={{ marginTop: "14px", padding: "14px", borderRadius: "10px", border: "1px solid rgba(16, 185, 129, 0.32)", background: "rgba(16, 185, 129, 0.08)" }}>
              <strong style={{ color: "var(--emerald-400)" }}>Estimated sample: {samplingEstimate.sampleSize.toLocaleString()} participants</strong>
              <p style={{ margin: "5px 0 0", color: "var(--text-secondary)", fontSize: "0.84rem" }}>
                Invite about {samplingEstimate.invitations.toLocaleString()} people at the entered response rate. {samplingEstimate.requiredInvitations > samplingEstimate.population ? "The estimate exceeds the population, so even inviting everyone may not reach the target sample at this response rate. " : ""}{samplingEstimate.method === "cochran" ? `Cochran finite-population correction; ${samplingEstimate.confidence}% confidence.` : "Yamane finite-population estimate."} This is a planning estimate, not evidence that participants were selected or data collected.
              </p>
            </div>
          ) : (
            <p role="status" className="visual-plan-note" style={{ marginTop: "10px" }}>Enter a valid population size and assumptions to calculate an estimate.</p>
          )}
        </div>

        <div className="ai-card">
          <h4>Front matter and appendices</h4>
          <p className="visual-plan-note">
            Title page, declaration, certification, table of contents, lists of tables and figures, and references are generated automatically. 
            Use the candidate fields below to set your details, and load pre-formatted Nigerian sample templates for Dedication, Acknowledgements, and Abstract.
          </p>

          {/* Candidate & Project Metadata Live Editor */}
          <div style={{ background: "rgba(255,255,255,0.03)", padding: "14px", borderRadius: "var(--radius-sm)", border: "1px solid rgba(255,255,255,0.08)", marginBottom: "16px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "10px" }}>
              <h5 style={{ margin: 0, color: "var(--violet-300)", fontSize: "0.86rem", fontWeight: 600 }}>🎓 Candidate & Supervisor Information</h5>
              <span style={{ fontSize: "0.72rem", color: "var(--text-muted)" }}>Pre-fills title page, declaration & certification</span>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px" }}>
              <div>
                <label className="form-label" style={{ fontSize: "0.76rem" }}>Student Full Name</label>
                <input
                  className="form-input"
                  style={{ fontSize: "0.82rem", padding: "6px 10px" }}
                  placeholder="e.g. ADEDOKUN, Samuel Oluwaseun"
                  value={project.studentName || ""}
                  onChange={(e) => persistProject({ ...project, studentName: e.target.value })}
                />
              </div>
              <div>
                <label className="form-label" style={{ fontSize: "0.76rem" }}>Matriculation Number</label>
                <input
                  className="form-input"
                  style={{ fontSize: "0.82rem", padding: "6px 10px" }}
                  placeholder="e.g. 190408012 / UNILAG/2019/..."
                  value={project.matricNumber || ""}
                  onChange={(e) => persistProject({ ...project, matricNumber: e.target.value })}
                />
              </div>
              <div>
                <label className="form-label" style={{ fontSize: "0.76rem" }}>Project Supervisor</label>
                <input
                  className="form-input"
                  style={{ fontSize: "0.82rem", padding: "6px 10px" }}
                  placeholder="e.g. Dr. A. B. Adeleke"
                  value={project.supervisor || ""}
                  onChange={(e) => persistProject({ ...project, supervisor: e.target.value })}
                />
              </div>
              <div>
                <label className="form-label" style={{ fontSize: "0.76rem" }}>Department / Degree</label>
                <input
                  className="form-input"
                  style={{ fontSize: "0.82rem", padding: "6px 10px" }}
                  placeholder="e.g. Computer Science"
                  value={project.department || ""}
                  onChange={(e) => persistProject({ ...project, department: e.target.value })}
                />
              </div>
            </div>
          </div>

          {/* Dedication with Sample Button */}
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: "12px", marginBottom: "4px" }}>
            <label className="form-label" htmlFor="fm-dedication" style={{ margin: 0 }}>Dedication (short, optional)</label>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              style={{ fontSize: "0.72rem", padding: "3px 8px" }}
              onClick={() => setFrontMatter("dedication", getSampleDedication(project))}
            >
              ⚡ Load Nigerian Dedication Sample
            </button>
          </div>
          <textarea
            id="fm-dedication"
            className="refinement-input"
            rows="3"
            value={project.frontMatter?.dedication || ""}
            onChange={(e) => setFrontMatter("dedication", e.target.value)}
            placeholder="Dedicate your work to God, family, or mentors..."
          />

          {/* Acknowledgements with Sample Button */}
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: "14px", marginBottom: "4px" }}>
            <label className="form-label" htmlFor="fm-ack" style={{ margin: 0 }}>Acknowledgements (one page maximum)</label>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              style={{ fontSize: "0.72rem", padding: "3px 8px" }}
              onClick={() => setFrontMatter("acknowledgements", getSampleAcknowledgements(project))}
            >
              ⚡ Load Nigerian Acknowledgements Sample
            </button>
          </div>
          <textarea
            id="fm-ack"
            className="refinement-input"
            rows="4"
            value={project.frontMatter?.acknowledgements || ""}
            onChange={(e) => setFrontMatter("acknowledgements", e.target.value)}
            placeholder="Acknowledge God, your supervisor, department, family, and colleagues..."
          />

          {/* Abstract with Sample and AI Drafting Buttons */}
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: "14px", marginBottom: "4px" }}>
            <label className="form-label" htmlFor="fm-abstract" style={{ margin: 0 }}>Abstract (150&ndash;300 words)</label>
            <div style={{ display: "flex", gap: "6px" }}>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                style={{ fontSize: "0.72rem", padding: "3px 8px" }}
                onClick={() => setFrontMatter("abstract", getSampleAbstract(project))}
              >
                ⚡ Load Academic Abstract Sample
              </button>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                style={{ fontSize: "0.72rem", padding: "3px 8px" }}
                onClick={generateAbstract}
                disabled={isAbstractLoading}
              >
                {isAbstractLoading ? "Drafting with AI..." : "✨ Draft from Chapters (AI)"}
              </button>
            </div>
          </div>
          <textarea
            id="fm-abstract"
            className="refinement-input"
            rows="6"
            value={project.frontMatter?.abstract || ""}
            onChange={(e) => setFrontMatter("abstract", e.target.value)}
            placeholder="Comprehensive academic abstract: background, methodology, empirical findings, and recommendations..."
          />

          <label className="form-label" htmlFor="fm-abbr" style={{ marginTop: "14px" }}>List of abbreviations (optional)</label>
          <textarea id="fm-abbr" className="refinement-input" rows="3" value={project.frontMatter?.abbreviations || ""} onChange={(e) => setFrontMatter("abbreviations", e.target.value)} />
          
          <label className="form-label" htmlFor="appendices" style={{ marginTop: "14px" }}>Appendices (questionnaires, raw data, letters, code; start each with &ldquo;Appendix A&rdquo;)</label>
          <textarea id="appendices" className="refinement-input" rows="4" value={project.appendices || ""} onChange={(e) => persistProject({ ...project, appendices: e.target.value })} />
        </div>

        <div className="ai-card">
          <h4>Related document suggestions</h4>
          <p className="visual-plan-note">
            Find scholarly works related to this project, the current chapter, and uploaded source filenames. Only these topic terms are sent to OpenAlex; document contents are not. Suggestions are never added automatically.
          </p>
          <button
            type="button"
            className="ai-tool-button"
            onClick={suggestRelatedSources}
            disabled={!projectContext || isSuggestingSources}
          >
            {isSuggestingSources ? "Finding related works..." : "Suggest related documents"}
          </button>
          {!projectContext && (
            <p className="visual-plan-note">Upload project documents to get suggestions based on your materials.</p>
          )}
          {relatedSourceError && <p className="form-error" role="alert">{relatedSourceError}</p>}
          {relatedSourceResults.map((work) => {
            const isAdded = approvedReferences.some((reference) => reference.doi === work.doi);
            return (
              <div className="visual-plan-item" key={work.doi}>
                <strong>{work.title}</strong>
                <span>{formatReference(work, project.citationStyle)}</span>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => addReference(work)}
                  disabled={isAdded}
                >
                  {isAdded ? "Added to references" : "Add to references"}
                </button>
              </div>
            );
          })}
          <p className="visual-plan-note">
            Adding a work saves its citation and abstract to project references for chapter-writing context; its full text is not downloaded.
          </p>
        </div>

        <div className="ai-card">
          <h4>Scholarly sources</h4>
          <p className="visual-plan-note">Search a public scholarly index (OpenAlex). Only works you add are cited and listed in your references. Check each one before relying on it.</p>
          <form onSubmit={searchSources} style={{ display: "flex", gap: "8px" }}>
            <input
              className="form-input"
              value={sourceQuery}
              onChange={(e) => setSourceQuery(e.target.value)}
              placeholder="Topic keywords"
              aria-label="Search scholarly sources"
              minLength={3}
              required
            />
            <button className="btn btn-secondary btn-sm" type="submit" disabled={isSearchingSources}>
              {isSearchingSources ? "Searching..." : "Search"}
            </button>
          </form>
          {sourceSearchError && <div><p className="form-error" role="alert">{sourceSearchError}</p>
            {sourceQuery.trim().length >= 3 && <button type="button" className="btn btn-secondary btn-sm" disabled={isSearchingSources} onClick={event => searchSources(event, true)}>Send these search terms to Crossref instead</button>}
          </div>}
          {sourceResults.map((work) => (
            <div className="visual-plan-item" key={work.doi}>
              <strong>{work.title}</strong>
              <span>{formatReference(work, project.citationStyle)}</span>
              <button
                className="btn btn-secondary btn-sm"
                onClick={() => addReference(work)}
                disabled={approvedReferences.some((reference) => reference.doi === work.doi)}
              >
                {approvedReferences.some((reference) => reference.doi === work.doi) ? "Added" : "Add to references"}
              </button>
            </div>
          ))}
          {approvedReferences.length > 0 && (
            <>
              <h4 style={{ marginTop: "12px" }}>Approved references ({approvedReferences.length})</h4>
              {approvedReferences.map((reference) => (
                <div className="visual-plan-item" key={reference.doi}>
                  <span>{formatReference(reference, project.citationStyle)}</span>
                  <button className="btn btn-ghost btn-sm" onClick={() => removeReference(reference.doi)}>Remove</button>
                </div>
              ))}
            </>
          )}
        </div>

        <div className="ai-card document-context-card">
          <h4>Project documents</h4>
          {projectContext ? (
            <>
              <p>{projectContext.guidelineName} + {projectContext.sources.length} source document(s)</p>
              <label className="consent-label">
                <input
                  type="checkbox"
                  checked={allowAiProcessing}
                  onChange={(e) => setAllowAiProcessing(e.target.checked)}
                />
                Send uploaded chapters, project documents, supervisor feedback text or images, or derived visual prompts to Gemini for writing, refinement, or image generation. Google usage limits and charges may apply.
              </label>
            </>
          ) : (
            <p>No project documents uploaded. Start a new project or import Chapters 1-3 and supporting documents to enable chapter writing.</p>
          )}
        </div>

        {/* AI Output Result Box */}
        <div className="ai-card" style={{ minHeight: "140px" }}>
          <h4>Draft status</h4>
          {isAiLoading ? (
            <div className="generation-progress-pipeline">
              <div className="pipeline-header">
                <div className="pipeline-title">
                  <span className="pulse-dot"></span>
                  <strong>Generating Chapter {currentChapter}...</strong>
                </div>
                <div className="pipeline-timer">⏱️ {elapsedSeconds}s elapsed</div>
              </div>
              
              <p className="pipeline-wait-note" role="status">
                {elapsedSeconds >= 60 ? "Still waiting for your chapter. Keep this tab open. You don’t need to submit again." : "Keep this tab open while your draft is prepared. A short first draft may need a second pass."}
              </p>
              <div className="pipeline-steps">
                <div className="pipeline-step active">
                  <span className="step-icon">●</span>
                  <span>Generating the complete chapter. Its text appears here when the response is ready.</span>
                </div>
              </div>
              
              {keysStatus && <div className="pipeline-footer-info">
                <span>Engine: <code>{keysStatus?.model || "gemini-3.5-flash"}</code></span>
                <span>Failover Pool: <strong>{keysStatus?.totalKeys || 3} Keys Active</strong></span>
              </div>}
            </div>
          ) : aiFeedback ? (
            <div style={{ fontSize: "0.85rem", color: "#e2e8f0", lineHeight: "1.6", whiteSpace: "pre-line" }}>
              {aiFeedback}
            </div>
          ) : (
            <p style={{ fontSize: "0.82rem", color: "var(--text-muted)", fontStyle: "italic" }}>
              Choose Write Chapter to create a source-grounded draft, or enter feedback and choose Refine Current Draft.
            </p>
          )}
          {pendingSupervisorDraft?.chapter === currentChapter && (
            <div style={{ marginTop: "16px" }}>
              <h4>Revised Chapter {currentChapter} preview</h4>
              <p className="visual-plan-note">
                Review this version before applying it. Your existing chapter has not been replaced.
              </p>
              <h5 style={{ margin: "12px 0 8px", color: "var(--violet-200)" }}>Supervisor feedback breakdown</h5>
              <div style={{ display: "grid", gap: "8px", marginBottom: "12px" }}>
                {pendingSupervisorDraft.feedbackBreakdown.map((item, index) => (
                  <div key={`${item.sourceId}-${index}`} className="note-item">
                    <strong style={{ display: "block", color: "#ffffff", fontSize: "0.82rem" }}>
                      {item.status === "addressed" ? "Addressed" : item.status === "partially_addressed" ? "Partially addressed" : "Needs clarification"}
                      {item.source ? ` · ${item.source}` : ""}
                    </strong>
                    <p style={{ margin: "6px 0 0", color: "var(--text-secondary)", fontSize: "0.8rem" }}>
                      Feedback: {item.correction}
                    </p>
                    <p style={{ margin: "4px 0 0", color: "#e2e8f0", fontSize: "0.8rem" }}>
                      Change made: {item.action}
                    </p>
                  </div>
                ))}
              </div>
              {pendingSupervisorDraft.feedbackBreakdown.some((item) => item.status !== "addressed") && (
                <p className="form-error" role="alert">
                  Some feedback could not be fully applied. Review these items and clarify them before accepting the revision if needed.
                </p>
              )}
              <textarea
                className="refinement-input"
                rows="12"
                value={pendingSupervisorDraft.content}
                readOnly
                aria-label={`Revised Chapter ${currentChapter} preview`}
              />
              <div style={{ display: "flex", gap: "8px", marginTop: "10px", flexWrap: "wrap" }}>
                <button type="button" className="btn btn-primary btn-sm" onClick={applySupervisorDraft} disabled={isAiLoading}>
                  Apply revised chapter
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  disabled={isAiLoading}
                  onClick={() => {
                    setPendingSupervisorDraft(null);
                    setAiFeedback("Revision discarded. Your existing chapter remains unchanged.");
                  }}
                >
                  Discard revision
                </button>
              </div>
            </div>
          )}
        </div>

        {(visualPlan.length > 0 || diagramCode) && (
          <div className="ai-card">
            <h4>Visuals to review</h4>
            <p className="visual-plan-note">AI-suggested figures based on the chapter. Confirm accuracy and add required source notes before submission.</p>
            {visualPlan.map((visual, index) => (
              <div className="visual-plan-item" key={`${visual.title}-${index}`}>
                <strong>{visual.title}</strong>
                <span>{visual.placement}</span>
                <span>{visual.caption}</span>
                {visual.imagePrompt && <small>Image prompt: {visual.imagePrompt}</small>}
                {visual.imagePrompt && (
                  <button
                    className="btn btn-secondary btn-sm"
                    onClick={() => generateImage(visual, index)}
                    disabled={imageLoadingIndex === index || !allowAiProcessing}
                  >
                    {imageLoadingIndex === index ? "Generating image..." : "Generate image"}
                  </button>
                )}
                {generatedImages[index] && (
                  <>
                    <img className="generated-project-image" src={generatedImages[index]} alt={visual.title} />
                    <a
                      className="btn btn-secondary btn-sm"
                      href={generatedImages[index]}
                      download={`${visual.title.replace(/[^a-z0-9]+/gi, "_")}.png`}
                    >
                      Download image
                    </a>
                  </>
                )}
              </div>
            ))}
            {diagramCode && (
              <div style={{ marginTop: "14px", padding: "14px", background: "rgba(15, 23, 42, 0.75)", border: "1px solid rgba(139, 92, 246, 0.3)", borderRadius: "8px" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "8px" }}>
                  <strong style={{ fontSize: "0.88rem", color: "#ffffff" }}>📊 Chapter Flowchart</strong>
                  <span style={{ fontSize: "0.7rem", padding: "2px 6px", borderRadius: "4px", background: "rgba(56, 189, 248, 0.2)", color: "#38bdf8", fontWeight: 600 }}>
                    Live SVG
                  </span>
                </div>
                <div style={{ background: "#ffffff", borderRadius: "6px", padding: "10px", maxHeight: "220px", overflow: "auto", display: "flex", justifyContent: "center", marginBottom: "10px" }}>
                  <MermaidDiagram code={diagramCode} id={`sidebar-ch${currentChapter}`} />
                </div>
                <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
                  <button className="btn btn-secondary btn-sm" onClick={handleDownloadDiagramSvg} style={{ flex: 1, fontSize: "0.78rem" }}>
                    💾 SVG
                  </button>
                  <button className="btn btn-secondary btn-sm" onClick={() => openDiagramStudioModal(diagramCode, `Figure ${currentChapter}.1: Methodological Framework`)} style={{ flex: 1, fontSize: "0.78rem" }}>
                    ✏️ Edit
                  </button>
                  <button className="btn btn-ghost btn-sm" onClick={handleRegenerateChapterFlowchart} title="Reset to standard template" style={{ fontSize: "0.78rem" }}>
                    🔄
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* In-Text Citations Reference Helper */}
        <div className="ai-card">
          <h4>Source policy</h4>
          <p className="visual-plan-note">The chapter writer uses earlier chapters and uploaded project sources to maintain continuity. Review generated content, citations, and any missing evidence with your supervisor.</p>
        </div>
      </aside>
    </main>
  );
}
