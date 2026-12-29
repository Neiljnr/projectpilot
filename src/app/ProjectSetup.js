import React from "react";
import Modal from "./Modal";
import { CHAPTER_STRUCTURES } from "../lib/nigerian-format";

export default function ProjectSetup({
  topicOnly, setTopicOnly, startTopics,
  setIsNewProjectModalOpen,
  projectSetupMode,
  handleCreateProject,
  setProjectSetupMode,
  setFormError,
  newDegree,
  setNewDegree,
  resetTopicSuggestions,
  newDept,
  setNewDept,
  newInstitution,
  setNewInstitution,
  newStudentName,
  setNewStudentName,
  newMatricNumber,
  setNewMatricNumber,
  newFaculty,
  setNewFaculty,
  newTopicInterest,
  setNewTopicInterest,
  topicConsent,
  setTopicConsent,
  generateTopicIdeas,
  topicIdeasLoading,
  accountUser,
  topicAssistError,
  topicIdeas,
  selectedTopicIdea,
  setSelectedTopicIdea,
  setNewTitle,
  newSupervisor,
  setNewSupervisor,
  newTargetDate,
  setNewTargetDate,
  newTitle,
  handleChapterFileChange,
  chapterFiles,
  setGuidelineFile,
  guidelineFile,
  handleSourceFilesChange,
  sourceFiles,
  formError,
  newStructure,
  setNewStructure,
  newCitation,
  setNewCitation,
  isAiLoading
}) {
  const body = React.useRef(null);
  const proceed = () => {
    setTopicOnly(false);
    body.current?.scrollTo(0, 0);
  };
  return (
    <Modal label={topicOnly ? "Generate project topics" : "Project Setup"} className="modal-overlay project-setup-overlay" onClick={() => setIsNewProjectModalOpen(false)}>
      <div className="modal-card project-setup-modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <h3 style={{ fontSize: "1.25rem", fontWeight: "700", color: "#ffffff" }}>
              {topicOnly ? "Generate project topics" : projectSetupMode === "continue" ? "Continue an Existing Project" : "New Academic Project Setup"}
            </h3>
            <p style={{ fontSize: "0.85rem", color: "var(--text-muted)", marginTop: "2px" }}>
              {topicOnly ? "Get three ideas to discuss with your supervisor. You can add your documents later." : projectSetupMode === "continue"
                ? "Import your first three chapters and the documents that supported your research."
                : "Provide your academic details to configure your project workspace."}
            </p>
          </div>
          <button
            className="btn btn-ghost btn-sm"
            style={{ fontSize: "1.2rem", padding: "4px 8px" }}
            onClick={() => setIsNewProjectModalOpen(false)}
          >
            ✕
          </button>
        </div>

        <form onSubmit={topicOnly ? event => { event.preventDefault(); if (!topicIdeasLoading) generateTopicIdeas(); } : handleCreateProject}>
          {!topicOnly && <div role="group" aria-label="Project setup type" style={{ display: "flex", gap: "8px", padding: "16px 24px 0" }}>
            <button
              type="button"
              className={`btn btn-sm ${projectSetupMode === "new" ? "btn-primary" : "btn-secondary"}`}
              aria-pressed={projectSetupMode === "new"}
              onClick={() => {
                setProjectSetupMode("new");
                setFormError("");
              }}
            >
              Start a new project
            </button>
            <button
              type="button"
              className={`btn btn-sm ${projectSetupMode === "continue" ? "btn-primary" : "btn-secondary"}`}
              aria-pressed={projectSetupMode === "continue"}
              onClick={() => {
                setProjectSetupMode("continue");
                setFormError("");
              }}
            >
              Continue an existing project
            </button>
          </div>}
          <div className="modal-body" ref={body}>
            {!topicOnly && selectedTopicIdea && projectSetupMode === "new" && <p className="upload-help" role="status"><strong>Selected topic</strong> · {selectedTopicIdea.title}</p>}
            <div className="form-group">
              <label className="form-label">Degree Level & Program (required)</label>
              <select
                className="form-select"
                value={newDegree}
                onChange={(e) => { setNewDegree(e.target.value); resetTopicSuggestions(); }}
                required
              >
                <option value="B.Sc. Final Year Project">Undergraduate (B.Sc / B.Tech / B.A)</option>
                <option value="HND Final Year Capstone">Polytechnic Higher National Diploma (HND)</option>
                <option value="M.Sc. Master's Dissertation">Master&apos;s Dissertation (M.Sc / MBA / M.Ed)</option>
                <option value="Ph.D. Doctoral Thesis">Doctoral Dissertation (Ph.D)</option>
              </select>
            </div>

            <div className="project-details-grid" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "16px" }}>
              <div className="form-group">
                <label className="form-label">Academic Department (required)</label>
                <input
                  className="form-input"
                  aria-label="Academic department" maxLength={160} value={newDept}
                  onChange={(e) => { setNewDept(e.target.value); resetTopicSuggestions(); }}
                  placeholder="e.g. Computer Science, Accounting"
                  required
                />
              </div>

              <div className="form-group">
                <label className="form-label">University / Institution ({topicOnly ? "optional" : "required"})</label>
                <input
                  className="form-input"
                  aria-label="University or institution" maxLength={160} value={newInstitution}
                  onChange={(e) => { setNewInstitution(e.target.value); resetTopicSuggestions(); }}
                  placeholder="e.g. UNILAG, UI, OAU, UNN, Covenant"
                  required
                />
              </div>
            </div>

            {projectSetupMode === "new" && (
              <section className="ai-card" aria-labelledby="topic-assistant-title">
                <h4 id="topic-assistant-title">{topicOnly ? "What interests you?" : "Topic ideas (optional)"}</h4>
                <p className="upload-help">Each suggestion includes an aim, objectives and research questions. Check originality and feasibility with your supervisor.</p>
                <label className="form-label" htmlFor="topic-interest">Research interest</label>
                <textarea
                  id="topic-interest"
                  className="form-textarea"
                  rows="3"
                  maxLength={1200}
                  value={newTopicInterest}
                  onChange={(event) => { setNewTopicInterest(event.target.value); resetTopicSuggestions(); }}
                  placeholder="e.g. How mobile banking affects access to savings for small businesses in my state"
                />
                <label className="consent-label" style={{ margin: "10px 0" }}>
                  <input type="checkbox" checked={topicConsent} onChange={(event) => setTopicConsent(event.target.checked)} />
                  Send my degree, department, institution, and research interest to the AI service to generate topic ideas.
                </label>
                <button type="button" className="btn btn-primary" onClick={accountUser ? generateTopicIdeas : startTopics} disabled={topicIdeasLoading || (Boolean(accountUser) && (!newDept.trim() || !topicConsent || newTopicInterest.trim().length < 8))}>
                  {!accountUser ? "Sign up or sign in for ideas" : topicIdeasLoading ? "Generating topic ideas..." : "Suggest 3 topic ideas"}
                </button>
                {!accountUser && <p className="upload-help" style={{ marginTop: "8px" }}>Sign in or create an account before requesting AI suggestions.</p>}
                {topicAssistError && <p className="form-error" role="alert">{topicAssistError}</p>}
                {topicIdeas.length > 0 && (
                  <div style={{ display: "grid", gap: "10px", marginTop: "14px" }}>
                    {topicIdeas.map((idea, index) => {
                      const selected = selectedTopicIdea?.title === idea.title;
                      return (
                        <article key={`${idea.title}-${index}`} style={{ padding: "14px", border: `1px solid ${selected ? "rgba(16, 185, 129, 0.55)" : "rgba(148, 163, 184, 0.2)"}`, borderRadius: "10px", background: "rgba(15, 23, 42, 0.45)" }}>
                          <h5 style={{ margin: "0 0 8px", color: "#fff" }}>{idea.title}</h5>
                          <p style={{ margin: "4px 0", color: "var(--text-secondary)", fontSize: "0.82rem" }}><strong>Problem to investigate:</strong> {idea.problemStatement}</p>
                          <p style={{ margin: "4px 0", color: "var(--text-secondary)", fontSize: "0.82rem" }}><strong>Aim:</strong> {idea.aim}</p>
                          <details style={{ marginTop: "8px", color: "var(--text-muted)", fontSize: "0.82rem" }}>
                            <summary>Objectives, questions, and feasibility checks</summary>
                            <strong>Objectives</strong><ul>{idea.objectives.map((item, itemIndex) => <li key={`objective-${itemIndex}`}>{item}</li>)}</ul>
                            <strong>Research questions</strong><ul>{idea.researchQuestions.map((item, itemIndex) => <li key={`question-${itemIndex}`}>{item}</li>)}</ul>
                            <strong>Confirm with your supervisor</strong><ul>{idea.feasibilityChecks.map((item, itemIndex) => <li key={`check-${itemIndex}`}>{item}</li>)}</ul>
                          </details>
                          <button
                            type="button"
                            className={`btn btn-sm ${selected ? "btn-secondary" : "btn-primary"}`}
                            style={{ marginTop: "10px" }}
                            aria-pressed={selected}
                            onClick={() => { setSelectedTopicIdea(idea); setNewTitle(idea.title); if (topicOnly) proceed(); }}
                          >
                            {topicOnly ? "Use this topic and continue" : selected ? "Selected for project" : "Use this draft topic"}
                          </button>
                        </article>
                      );
                    })}
                  </div>
                )}
              </section>
            )}

            {!topicOnly && <>
            <div className="student-details-grid" style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "12px" }}>
              <div className="form-group">
                <label className="form-label" htmlFor="student-name">
                  Student name ({projectSetupMode === "new" ? "required" : "optional"})
                </label>
                <input
                  id="student-name"
                  className="form-input"
                  value={newStudentName}
                  onChange={(e) => setNewStudentName(e.target.value)}
                  required={projectSetupMode === "new"}
                />
              </div>
              <div className="form-group">
                <label className="form-label" htmlFor="student-matric">
                  Matric number ({projectSetupMode === "new" ? "required" : "optional"})
                </label>
                <input
                  id="student-matric"
                  className="form-input"
                  value={newMatricNumber}
                  onChange={(e) => setNewMatricNumber(e.target.value)}
                  required={projectSetupMode === "new"}
                />
              </div>
              <div className="form-group">
                <label className="form-label" htmlFor="student-faculty">
                  Faculty ({projectSetupMode === "new" ? "required" : "optional"})
                </label>
                <input
                  id="student-faculty"
                  className="form-input"
                  value={newFaculty}
                  onChange={(e) => setNewFaculty(e.target.value)}
                  required={projectSetupMode === "new"}
                />
              </div>
            </div>

            <div className="student-details-grid" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px" }}>
              <div className="form-group">
                <label className="form-label" htmlFor="project-supervisor">Supervisor (optional)</label>
                <input id="project-supervisor" className="form-input" value={newSupervisor} onChange={(e) => setNewSupervisor(e.target.value)} />
              </div>
              <div className="form-group">
                <label className="form-label" htmlFor="project-target-date">
                  Target submission date ({projectSetupMode === "new" ? "required" : "optional"})
                </label>
                <input
                  id="project-target-date"
                  className="form-input"
                  type="date"
                  value={newTargetDate}
                  onChange={(e) => setNewTargetDate(e.target.value)}
                  required={projectSetupMode === "new"}
                />
              </div>
            </div>

            <div className="form-group">
              <label className="form-label">Working Project Topic / Title (required)</label>
              <textarea
                className="form-textarea"
                rows="3"
                value={newTitle}
                onChange={(e) => { setNewTitle(e.target.value); if (e.target.value !== selectedTopicIdea?.title) setSelectedTopicIdea(null); }}
                placeholder="e.g. Design and Implementation of an AI-Powered Fraud Detection System for Nigerian FinTech Startups"
                required
              />
            </div>

            {projectSetupMode === "continue" && (
              <div className="form-group document-upload-group">
                <label className="form-label">Upload your existing chapters (required)</label>
                <p className="upload-help">Choose one file for each chapter. ProjectPilot will import these into Chapters 1-3 and use them to keep the remaining chapters consistent. Use text-readable/searchable PDFs, DOCX, TXT, or Markdown files; scanned image-only PDFs are not supported. Maximum 4 MB per file. Remove private data first. <a className="info-link" href="/data-protection" target="_blank" rel="noopener">How uploads are handled</a></p>
                {[1, 2, 3].map((chapterNumber, index) => (
                  <div className="form-group" key={chapterNumber}>
                    <label className="form-label" htmlFor={`existing-chapter-${chapterNumber}`}>Chapter {chapterNumber}</label>
                    <input
                      id={`existing-chapter-${chapterNumber}`}
                      className="form-input file-input"
                      type="file"
                      accept=".pdf,.docx,.txt,.md"
                      required
                      onChange={(event) => handleChapterFileChange(index, event)}
                    />
                    {chapterFiles[index] && <span className="selected-file">{chapterFiles[index].name}</span>}
                  </div>
                ))}
              </div>
            )}

            <div className="form-group document-upload-group">
              <label className="form-label" htmlFor="department-guideline">
                Department / university project guideline ({projectSetupMode === "continue" ? "optional" : "required"})
              </label>
              <p className="upload-help">
                {projectSetupMode === "continue"
                  ? "If available, upload the guideline so the remaining chapters match your department's requirements. Without one, the outline follows your imported chapters and the selected chapter structure."
                  : "Upload the document that specifies your required chapter structure and formatting. This is separate from your 3 project documents."}
                {" "}Use a text-readable/searchable PDF, DOCX, TXT, or Markdown file; scanned image-only PDFs are not supported. Maximum 4 MB per file.
              </p>
              <input
                id="department-guideline"
                className="form-input file-input"
                type="file"
                accept=".pdf,.docx,.txt,.md"
                required={projectSetupMode === "new"}
                onChange={(e) => setGuidelineFile(e.target.files?.[0] || null)}
              />
              {guidelineFile && <span className="selected-file">{guidelineFile.name}</span>}
            </div>

            <div className="form-group document-upload-group">
              <label className="form-label" htmlFor="project-sources">
                {projectSetupMode === "continue"
                  ? "Documents that supported the writing (at least one required)"
                  : "Documents related to your project (at least one required)"}
              </label>
              <p className="upload-help">
                {projectSetupMode === "continue"
                  ? "Upload the proposal, research materials, reports, dataset, or other documents used to write the first chapters. ProjectPilot will use these with Chapters 1-3 when drafting the remaining chapters."
                  : "Choose useful sources, such as your proposal, approved topic, research materials, report, or dataset."}
                {" "}Choose up to 3. Only material from these files may be cited. Use text-readable/searchable PDFs, DOCX, TXT, or Markdown; scanned image-only PDFs are not supported. Maximum 4 MB per file.
              </p>
              <input
                id="project-sources"
                className="form-input file-input"
                type="file"
                accept=".pdf,.docx,.txt,.md"
                multiple
                required
                onChange={handleSourceFilesChange}
              />
              {sourceFiles.length > 0 && (
                <ul className="selected-file-list">
                  {sourceFiles.map((file) => <li key={`${file.name}-${file.lastModified}`}>{file.name}</li>)}
                </ul>
              )}
            </div>

            {formError && <p className="form-error" role="alert">{formError}</p>}

            <div className="form-group">
              <label className="form-label" htmlFor="chapter-structure">
                {projectSetupMode === "continue" ? "Structure for remaining chapters (required)" : "Chapter structure (required)"}
              </label>
              <select id="chapter-structure" className="form-select" value={newStructure} onChange={(e) => setNewStructure(e.target.value)} required>
                {Object.entries(CHAPTER_STRUCTURES).map(([key, structure]) => (
                  <option key={key} value={key}>{structure.label}</option>
                ))}
              </select>
              <p className="upload-help">
                {projectSetupMode === "continue"
                  ? "This structure is used for chapters after the three you import. Your uploaded department guideline takes priority."
                  : "This is the common Nigerian format. Use &ldquo;Build outline from guideline&rdquo; in the studio to match your department handbook, which always takes priority."}
              </p>
            </div>

            <div className="form-group">
              <label className="form-label">Required Citation & Formatting Style</label>
              <select
                className="form-select"
                value={newCitation}
                onChange={(e) => setNewCitation(e.target.value)}
                required
              >
                <option value="APA 7th Edition">APA 7th Edition (Standard for Sciences & Social Sciences)</option>
                <option value="Harvard Referencing">Harvard Referencing System</option>
                <option value="IEEE Format">IEEE Format (Engineering & Computer Science)</option>
                <option value="MLA 9th Edition">MLA 9th Edition (Humanities & Literature)</option>
                <option value="Chicago Manual of Style">Chicago Manual of Style (17th Ed)</option>
              </select>
            </div>
            </>}
          </div>

          <div className="modal-footer">
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => setIsNewProjectModalOpen(false)}
            >
              Cancel
            </button>
            {topicOnly ? <button type="button" className="btn btn-secondary btn-sm" onClick={proceed}>I have a topic</button> : <button type="submit" className="btn btn-primary btn-sm" disabled={isAiLoading}>
              {isAiLoading
                ? "Reading project documents..."
                : projectSetupMode === "continue"
                  ? "Import Chapters 1-3 & Continue →"
                  : "Launch Chapter Workspace →"}
            </button>}
          </div>
        </form>
      </div>
    </Modal>
  );
}
