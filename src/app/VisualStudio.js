import React from "react";
import Modal from "./Modal";

export default function VisualStudio({
  setIsVisualStudioOpen,
  visualKind,
  setVisualKind,
  setVisualError,
  visualTargetChapter,
  setVisualTargetChapter,
  setVisualTargetHeading,
  currentChapter,
  visualInsertPosition,
  setVisualInsertPosition,
  project,
  visualDescription,
  setVisualDescription,
  visualSuppliedData,
  setVisualSuppliedData,
  allowAiProcessing,
  setAllowAiProcessing,
  visualError,
  handleGenerateVisual,
  visualGenerating,
  handleDownloadVisual,
  setIsTableModalOpen,
  setIsDiagramModalOpen,
  tableCaption,
  setTableCaption,
  tableHeaders,
  setTableHeaders,
  tableRowsData,
  setTableRowsData,
  diagramModalCaption,
  setDiagramModalCaption,
  diagramModalCode,
  setDiagramModalCode,
  visualPreviewRef,
  visualPreviewError,
  visualNotes,
  visualTargetHeading,
  getSectionHeadings,
  handleInsertVisualIntoProject
}) {
  return (
    <Modal label="Visual Studio" className="modal-overlay" onClick={() => setIsVisualStudioOpen(false)}>
      <div className="modal-card" style={{ maxWidth: "1000px", maxHeight: "92vh", overflowY: "auto" }} onClick={(event) => event.stopPropagation()}>
        <div className="modal-header">
          <div>
            <span className="badge badge-violet" style={{ marginBottom: "6px" }}>Tables & Diagrams</span>
            <h3 style={{ fontSize: "1.2rem", fontWeight: "700", color: "#ffffff" }}>Visual Studio</h3>
            <p style={{ fontSize: "0.85rem", color: "var(--text-muted)", marginTop: "3px" }}>
              Describe what you need, review the result, then download it or insert it into a chapter.
            </p>
          </div>
          <button className="btn btn-ghost btn-sm" onClick={() => setIsVisualStudioOpen(false)} aria-label="Close visual studio">✕</button>
        </div>

        <div className="modal-body">
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: "14px" }}>
            <div className="form-group">
              <label className="form-label" htmlFor="visual-kind">Visual type</label>
              <select
                id="visual-kind"
                className="form-select"
                value={visualKind}
                onChange={(event) => {
                  setVisualKind(event.target.value);
                  setVisualError("");
                }}
              >
                <option value="table">Academic table</option>
                <option value="flowchart">Process flowchart</option>
                <option value="diagram">Other Mermaid diagram</option>
              </select>
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="visual-target-chapter">Insert into chapter</label>
              <select
                id="visual-target-chapter"
                className="form-select"
                value={visualTargetChapter}
                onChange={(event) => {
                  setVisualTargetChapter(event.target.value);
                  setVisualTargetHeading("");
                  if (event.target.value !== String(currentChapter) && visualInsertPosition === "cursor") {
                    setVisualInsertPosition("end");
                  }
                }}
              >
                {Object.entries(project.chapters || {}).map(([chapterNumber, chapter]) => (
                  <option key={chapterNumber} value={chapterNumber}>
                    Chapter {chapterNumber}: {chapter.title}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="visual-description">
              What should the {visualKind === "table" ? "table" : visualKind === "flowchart" ? "flowchart" : "diagram"} show?
            </label>
            <textarea
              id="visual-description"
              className="form-textarea"
              rows="3"
              maxLength={6000}
              value={visualDescription}
              onChange={(event) => setVisualDescription(event.target.value)}
              placeholder={visualKind === "table"
                ? "Describe the table's purpose, columns, categories, and how the supplied figures should be organized."
                : "Describe the steps or components and how they connect. Include the order and any decision branches you want shown."}
            />
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="visual-supplied-data">
              {visualKind === "table" ? "Your actual data or table values (optional)" : "Exact labels, steps, and relationships (optional)"}
            </label>
            <textarea
              id="visual-supplied-data"
              className="form-textarea"
              rows="3"
              maxLength={12000}
              value={visualSuppliedData}
              onChange={(event) => setVisualSuppliedData(event.target.value)}
              placeholder={visualKind === "table"
                ? "Paste the real results you want shown. Missing values will be marked “Not provided”; the generator will not invent statistics."
                : "List only the steps and relationships that should appear. Missing details will be flagged for review."}
            />
          </div>

          <label className="consent-label" style={{ marginBottom: "14px" }}>
            <input
              type="checkbox"
              checked={allowAiProcessing}
              onChange={(event) => setAllowAiProcessing(event.target.checked)}
            />
            Send this description and any supplied details to Gemini to generate the visual.
          </label>

          {visualError && <p className="form-error" role="alert">{visualError}</p>}

          <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", marginBottom: "16px" }}>
            <button className="btn btn-primary btn-sm" onClick={handleGenerateVisual} disabled={visualGenerating}>
              {visualGenerating ? "Generating visual..." : "Generate preview"}
            </button>
            <button className="btn btn-secondary btn-sm" onClick={handleDownloadVisual}>
              Download {visualKind === "table" ? "CSV" : "SVG"}
            </button>
            {visualKind === "table" ? (
              <button
                className="btn btn-ghost btn-sm"
                onClick={() => {
                  setIsVisualStudioOpen(false);
                  setIsTableModalOpen(true);
                }}
              >
                Open manual table editor
              </button>
            ) : (
              <button
                className="btn btn-ghost btn-sm"
                onClick={() => {
                  setIsVisualStudioOpen(false);
                  setIsDiagramModalOpen(true);
                }}
              >
                Open manual diagram editor
              </button>
            )}
          </div>

          {visualKind === "table" ? (
            <>
              <div className="form-group">
                <label className="form-label" htmlFor="visual-table-caption">Table caption</label>
                <input
                  id="visual-table-caption"
                  className="form-input"
                  value={tableCaption}
                  onChange={(event) => setTableCaption(event.target.value)}
                />
              </div>
              <div className="table-builder-grid-wrap">
                <table className="table-builder-table">
                  <thead>
                    <tr>
                      {tableHeaders.map((header, columnIndex) => (
                        <th key={`visual-header-${columnIndex}`}>
                          <input
                            aria-label={`Table column ${columnIndex + 1} heading`}
                            value={header}
                            onChange={(event) => setTableHeaders((current) =>
                              current.map((value, index) => index === columnIndex ? event.target.value : value)
                            )}
                          />
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {tableRowsData.map((row, rowIndex) => (
                      <tr key={`visual-row-${rowIndex}`}>
                        {tableHeaders.map((_, columnIndex) => (
                          <td key={`visual-cell-${rowIndex}-${columnIndex}`}>
                            <input
                              aria-label={`Table row ${rowIndex + 1}, column ${columnIndex + 1}`}
                              value={row[columnIndex] || ""}
                              onChange={(event) => setTableRowsData((current) =>
                                current.map((currentRow, index) =>
                                  index === rowIndex
                                    ? tableHeaders.map((__, cellIndex) => cellIndex === columnIndex ? event.target.value : currentRow[cellIndex] || "")
                                    : currentRow
                                )
                              )}
                            />
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                style={{ marginTop: "10px" }}
                onClick={() => setTableRowsData((current) => [...current, new Array(tableHeaders.length).fill("")])}
              >
                + Add row
              </button>
            </>
          ) : (
            <>
              <div className="form-group">
                <label className="form-label" htmlFor="visual-diagram-caption">Diagram caption</label>
                <input
                  id="visual-diagram-caption"
                  className="form-input"
                  value={diagramModalCaption}
                  onChange={(event) => setDiagramModalCaption(event.target.value)}
                />
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: "14px" }}>
                <div className="form-group">
                  <label className="form-label" htmlFor="visual-mermaid-code">Mermaid definition (editable)</label>
                  <textarea
                    id="visual-mermaid-code"
                    className="form-input"
                    style={{ fontFamily: "var(--font-mono)", minHeight: "260px", resize: "vertical" }}
                    value={diagramModalCode}
                    onChange={(event) => setDiagramModalCode(event.target.value)}
                  />
                </div>
                <div className="form-group">
                  <span className="form-label">Live preview</span>
                  <div
                    ref={visualPreviewRef}
                    className="diagram-preview"
                    style={{ minHeight: "260px", overflow: "auto", display: "flex", alignItems: "center", justifyContent: "center" }}
                    aria-label="Generated diagram preview"
                  />
                  {visualPreviewError && <p className="form-error" role="alert">{visualPreviewError}</p>}
                </div>
              </div>
            </>
          )}

          {visualNotes && (
            <p className="upload-help" role="status" style={{ marginTop: "12px" }}>
              Review note: {visualNotes}
            </p>
          )}

          <div className="form-group" style={{ marginTop: "20px" }}>
            <label className="form-label" htmlFor="visual-insert-position">Where should it go?</label>
            <select
              id="visual-insert-position"
              className="form-select"
              value={visualInsertPosition}
              onChange={(event) => {
                setVisualInsertPosition(event.target.value);
                setVisualTargetHeading("");
              }}
            >
              <option value="cursor" disabled={visualTargetChapter !== String(currentChapter)}>At the editor cursor in the current chapter</option>
              <option value="section">After a section heading in the selected chapter</option>
              <option value="end">At the end of the selected chapter</option>
            </select>
          </div>
          {visualInsertPosition === "section" && (
            <div className="form-group">
              <label className="form-label" htmlFor="visual-target-heading">Section heading</label>
              <select
                id="visual-target-heading"
                className="form-select"
                value={visualTargetHeading}
                onChange={(event) => setVisualTargetHeading(event.target.value)}
              >
                <option value="">Choose a heading</option>
                {getSectionHeadings(project.chapters[Number(visualTargetChapter)]?.content || "").map((heading, index) => (
                  <option key={`${heading}-${index}`} value={heading}>{heading}</option>
                ))}
              </select>
              {!getSectionHeadings(project.chapters[Number(visualTargetChapter)]?.content || "").length && (
                <p className="upload-help">This chapter has no numbered section headings yet. Add one, or insert the visual at the chapter end.</p>
              )}
            </div>
          )}
        </div>

        <div className="modal-footer">
          <button className="btn btn-secondary btn-sm" onClick={() => setIsVisualStudioOpen(false)}>Close</button>
          <button
            className="btn btn-primary btn-sm"
            onClick={handleInsertVisualIntoProject}
            disabled={visualKind === "table" ? tableHeaders.length < 2 || tableRowsData.length === 0 : !diagramModalCode.trim()}
          >
            Insert into Chapter {visualTargetChapter}
          </button>
        </div>
      </div>
    </Modal>
  );
}
