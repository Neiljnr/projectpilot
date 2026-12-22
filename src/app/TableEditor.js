import React from "react";
import Modal from "./Modal";

export default function TableEditor({
  setIsTableModalOpen,
  tableError,
  tableCaption,
  setTableCaption,
  applyTablePreset,
  tableHeaders,
  setTableHeaders,
  tableRowsData,
  setTableRowsData,
  handleInsertTableIntoEditor
}) {
  return (
    <Modal label="Table Editor" className="modal-overlay" onClick={() => setIsTableModalOpen(false)}>
      <div className="modal-card" style={{ maxWidth: "780px" }} onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <span className="badge badge-cyan" style={{ marginBottom: "6px" }}>APA 7th Format</span>
            <h3 style={{ fontSize: "1.2rem", fontWeight: "700", color: "#ffffff" }}>
              Interactive Table Builder
            </h3>
          </div>
          <button className="btn btn-ghost btn-sm" onClick={() => setIsTableModalOpen(false)}>✕</button>
        </div>

        <div className="modal-body">
          <p style={{ fontSize: "0.85rem", color: "var(--text-secondary)", marginBottom: "16px" }}>
            Design and populate your academic table. It will be inserted into your chapter and formatted as a genuine Word table upon export.
          </p>
          <p className="upload-help" role="note">
            Presets provide column headings only. Enter values from your actual project data; use “Not provided” when a value is unavailable.
          </p>
          {tableError && <p className="form-error" role="alert">{tableError}</p>}

          <div className="form-group">
            <label className="form-label">Table Title / Caption</label>
            <input
              className="form-input"
              value={tableCaption}
              onChange={(e) => setTableCaption(e.target.value)}
              placeholder="e.g. Table 4.1: Demographic Characteristics of Respondents"
            />
          </div>

          <div style={{ display: "flex", gap: "10px", alignItems: "center", marginBottom: "16px", flexWrap: "wrap" }}>
            <span style={{ fontSize: "0.8rem", color: "var(--text-muted)", fontWeight: "600" }}>Presets:</span>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => applyTablePreset("demographic")}>
              Demographics
            </button>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => applyTablePreset("evaluation")}>
              Model Evaluation
            </button>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => applyTablePreset("specs")}>
              System Specs
            </button>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => applyTablePreset("custom")}>
              Reset Blank
            </button>
          </div>

          <div className="table-builder-grid-wrap">
            <table className="table-builder-table">
              <thead>
                <tr>
                  {tableHeaders.map((header, colIdx) => (
                    <th key={colIdx}>
                      <input
                        value={header}
                        onChange={(e) => {
                          const updated = [...tableHeaders];
                          updated[colIdx] = e.target.value;
                          setTableHeaders(updated);
                        }}
                        placeholder={`Header ${colIdx + 1}`}
                      />
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {tableRowsData.map((row, rowIdx) => (
                  <tr key={rowIdx}>
                    {row.map((cell, colIdx) => (
                      <td key={colIdx}>
                        <input
                          value={cell}
                          onChange={(e) => {
                            const updated = tableRowsData.map((r, rI) =>
                              rI === rowIdx ? r.map((c, cI) => (cI === colIdx ? e.target.value : c)) : r
                            );
                            setTableRowsData(updated);
                          }}
                          placeholder="Value..."
                        />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div style={{ display: "flex", gap: "10px", marginTop: "8px" }}>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => {
                const newRow = new Array(tableHeaders.length).fill("");
                setTableRowsData([...tableRowsData, newRow]);
              }}
            >
              + Add Row
            </button>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => {
                if (tableHeaders.length < 8) {
                  setTableHeaders([...tableHeaders, `Column ${tableHeaders.length + 1}`]);
                  setTableRowsData(tableRowsData.map((r) => [...r, ""]));
                }
              }}
            >
              + Add Column
            </button>
          </div>
        </div>

        <div className="modal-footer">
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => setIsTableModalOpen(false)}>
            Cancel
          </button>
          <button type="button" className="btn btn-primary btn-sm" onClick={handleInsertTableIntoEditor}>
            ⊞ Insert Table into Manuscript
          </button>
        </div>
      </div>
    </Modal>
  );
}
