import React from "react";
import Modal from "./Modal";

export default function DiagramEditor({
  setIsDiagramModalOpen,
  diagramModalCaption,
  setDiagramModalCaption,
  applyDiagramPreset,
  diagramModalCode,
  setDiagramModalCode,
  diagramModalPreviewRef,
  handleInsertDiagramIntoEditor
}) {
  return (
    <Modal label="Diagram Editor" className="modal-overlay" onClick={() => setIsDiagramModalOpen(false)}>
      <div className="modal-card" style={{ maxWidth: "880px" }} onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <span className="badge badge-violet" style={{ marginBottom: "6px" }}>Academic Visuals</span>
            <h3 style={{ fontSize: "1.2rem", fontWeight: "700", color: "#ffffff" }}>
              Academic Diagram & Flowchart Studio
            </h3>
          </div>
          <button className="btn btn-ghost btn-sm" onClick={() => setIsDiagramModalOpen(false)}>✕</button>
        </div>

        <div className="modal-body">
          <p style={{ fontSize: "0.85rem", color: "var(--text-secondary)", marginBottom: "16px" }}>
            Draw process flows, system architectures, and conceptual frameworks. Live SVG preview updates as you type.
          </p>

          <div className="form-group">
            <label className="form-label">Figure Title / Caption</label>
            <input
              className="form-input"
              value={diagramModalCaption}
              onChange={(e) => setDiagramModalCaption(e.target.value)}
              placeholder="e.g. Figure 4.1: Research Methodology Flowchart"
            />
          </div>

          <div style={{ display: "flex", gap: "10px", alignItems: "center", marginBottom: "14px", flexWrap: "wrap" }}>
            <span style={{ fontSize: "0.8rem", color: "var(--text-muted)", fontWeight: "600" }}>Diagram Presets:</span>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => applyDiagramPreset("flowchart")}>
              Process Flowchart
            </button>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => applyDiagramPreset("architecture")}>
              System Architecture
            </button>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => applyDiagramPreset("framework")}>
              Conceptual Framework
            </button>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => applyDiagramPreset("sequence")}>
              Sequence Flow
            </button>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "16px", minHeight: "280px" }}>
            <div>
              <label className="form-label" style={{ fontSize: "0.8rem" }}>Mermaid Diagram Definition</label>
              <textarea
                className="form-input"
                style={{ fontFamily: "var(--font-mono)", fontSize: "0.85rem", height: "260px", resize: "none" }}
                value={diagramModalCode}
                onChange={(e) => setDiagramModalCode(e.target.value)}
                placeholder="Enter Mermaid diagram code..."
              />
            </div>
            <div>
              <label className="form-label" style={{ fontSize: "0.8rem" }}>Live Visual Rendering</label>
              <div
                ref={diagramModalPreviewRef}
                style={{
                  height: "260px",
                  background: "rgba(0, 0, 0, 0.3)",
                  border: "1px solid rgba(255, 255, 255, 0.08)",
                  borderRadius: "var(--radius-sm)",
                  padding: "16px",
                  overflow: "auto",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center"
                }}
              />
            </div>
          </div>
        </div>

        <div className="modal-footer">
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => setIsDiagramModalOpen(false)}>
            Cancel
          </button>
          <button type="button" className="btn btn-primary btn-sm" onClick={handleInsertDiagramIntoEditor}>
            📊 Insert Diagram into Manuscript
          </button>
        </div>
      </div>
    </Modal>
  );
}
