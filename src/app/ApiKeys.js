import React from "react";
import Modal from "./Modal";

export default function ApiKeys({
  setIsKeyModalOpen,
  keysStatus,
  customApiKey,
  setCustomApiKey,
  customKeyError,
  handleClearCustomKey,
  handleSaveCustomKey
}) {
  return (
    <Modal label="Api Keys" className="modal-overlay" onClick={() => setIsKeyModalOpen(false)}>
      <div className="modal-card" style={{ maxWidth: "600px" }} onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <span className="badge badge-emerald" style={{ marginBottom: "6px" }}>Auto-Failover Active</span>
            <h3 style={{ fontSize: "1.2rem", fontWeight: "700", color: "#ffffff" }}>
              Gemini API Key Failover Pool
            </h3>
          </div>
          <button className="btn btn-ghost btn-sm" onClick={() => setIsKeyModalOpen(false)}>✕</button>
        </div>

        <div className="modal-body">
          <p style={{ fontSize: "0.85rem", color: "var(--text-secondary)", marginBottom: "16px" }}>
            When writing limits or hourly quotas (429) are reached on one key, ProjectPilot automatically fails over to the next available backup key in the rotation pool so your writing is never interrupted.
          </p>

          <div style={{ fontSize: "0.85rem", fontWeight: "700", color: "#ffffff", marginBottom: "8px" }}>
            Configured Key Pool ({keysStatus.totalKeys || 3} Active):
          </div>

          <div className="key-pool-list">
            {(keysStatus.keys && keysStatus.keys.length > 0
              ? keysStatus.keys
              : [
                  { index: 1, preview: "AQ.Ab8...NwNwQ", isActive: true },
                  { index: 2, preview: "AQ.Ab8...fZ4w", isActive: false },
                  { index: 3, preview: "AQ.Ab8...JGWA", isActive: false }
                ]
            ).map((k) => (
              <div key={k.index} className={`key-pool-item ${k.isActive ? "active" : ""}`}>
                <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                  <span style={{ fontSize: "1.1rem" }}>{k.isActive ? "🟢" : "🛡️"}</span>
                  <div>
                    <div style={{ fontSize: "0.88rem", fontWeight: "600", color: "#ffffff" }}>
                      API Key #{k.index}
                    </div>
                    <div style={{ fontSize: "0.78rem", color: "var(--text-muted)", fontFamily: "var(--font-mono)" }}>
                      {k.preview}
                    </div>
                  </div>
                </div>
                <span className={`badge ${k.isActive ? "badge-emerald" : "badge-violet"}`}>
                  {k.isActive ? "Active Writing Key" : "Standby Backup"}
                </span>
              </div>
            ))}
          </div>

          <div className="form-group" style={{ marginTop: "20px" }}>
            <label className="form-label">Add / Override Custom API Key in Browser (Optional)</label>
            <input
              className="form-input"
              type="password"
              value={customApiKey}
              onChange={(e) => setCustomApiKey(e.target.value)}
              placeholder="Paste additional Gemini API key..."
            />
            {customKeyError && <p className="form-error">{customKeyError}</p>}
            <p className="upload-help">
              Keys are stored locally in your browser and used as top priority before falling back to .env.local keys.
            </p>
          </div>

          {customApiKey && (
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              style={{ color: "#f87171", padding: "4px 8px" }}
              onClick={handleClearCustomKey}
            >
              Clear Browser Key
            </button>
          )}
        </div>

        <div className="modal-footer">
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => setIsKeyModalOpen(false)}>
            Close
          </button>
          <button type="button" className="btn btn-primary btn-sm" onClick={handleSaveCustomKey}>
            Save & Activate Key
          </button>
        </div>
      </div>
    </Modal>
  );
}
