import { useRef } from 'react';

export default function SettingsPanel({ open, onClose, groqKey, onGroqKey, claudeKey, onClaudeKey, onExport, onImport, onClear }) {
  const fileRef = useRef();

  if (!open) return null;

  return (
    <div className="settings-backdrop" onClick={onClose}>
      <div className="settings-panel" onClick={e => e.stopPropagation()}>
        <div className="settings-head">
          <h2>Settings</h2>
          <button type="button" className="icon-btn" onClick={onClose}>×</button>
        </div>

        <section>
          <h3>Claude API key — thought classification</h3>
          <p className="muted">Used to classify new thoughts via AI. Falls back to local heuristics if absent.</p>
          <input
            type="password"
            value={claudeKey}
            onChange={e => onClaudeKey(e.target.value)}
            placeholder="sk-ant-…"
          />
        </section>

        <section>
          <h3>Groq key — graph cluster labels</h3>
          <p className="muted">Optional. Labels semantic clusters in the knowledge graph.</p>
          <input
            type="password"
            value={groqKey}
            onChange={e => onGroqKey(e.target.value)}
            placeholder="gsk_…"
          />
        </section>

        <section>
          <h3>Your data</h3>
          <p className="muted">Everything stays in this browser.</p>
          <div className="settings-actions">
            <button type="button" onClick={onExport}>Export backup</button>
            <button type="button" onClick={() => fileRef.current?.click()}>Import backup</button>
            <input
              ref={fileRef}
              type="file"
              accept=".json"
              hidden
              onChange={e => {
                const f = e.target.files?.[0];
                if (!f) return;
                const reader = new FileReader();
                reader.onload = () => onImport(reader.result);
                e.target.value = '';
              }}
            />
            <button type="button" className="danger" onClick={onClear}>Clear all thoughts</button>
          </div>
        </section>
      </div>
    </div>
  );
}
