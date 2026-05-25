import { useState, useEffect } from 'react';
import { DOMAIN_COLOR } from '../../constants/index.js';

export default function NodeDetailPanel({
  thought,
  neighbors,
  synthesis,
  updateThought,
  deleteThought,
  onClose,
  onSelectNeighbor,
}) {
  const [notes, setNotes] = useState(thought.notes || '');
  const color = DOMAIN_COLOR[thought.domain] || '#00d9b1';

  useEffect(() => {
    setNotes(thought.notes || '');
  }, [thought.id, thought.notes]);

  function saveNotes() {
    updateThought(thought.id, { notes });
  }

  return (
    <aside className="node-detail-panel" style={{ '--dc': color }}>
      <div className="ndp-header">
        <span className="domain-badge">{thought.domain}</span>
        <button type="button" className="icon-btn" onClick={onClose}>×</button>
      </div>
      <p className="ndp-text">{thought.text}</p>
      {(thought.tags || []).length > 0 && (
        <div className="ndp-tags">
          {thought.tags.map(tag => <span key={tag}>#{tag}</span>)}
        </div>
      )}
      {synthesis && <p className="ndp-synthesis">{synthesis}</p>}

      <label className="ndp-label">Notes</label>
      <textarea
        value={notes}
        onChange={e => setNotes(e.target.value)}
        onBlur={saveNotes}
        placeholder="Expand this idea…"
      />

      <div className="ndp-connected">
        <span className="ndp-label">Related thoughts ({neighbors.length})</span>
        {neighbors.length === 0 ? (
          <p className="muted">No connections yet — add more overlapping ideas.</p>
        ) : (
          <ul>
            {neighbors.map(n => (
              <li key={n.id}>
                <button type="button" className="neighbor-link" onClick={() => onSelectNeighbor(n.id)}>
                  {n.text.slice(0, 72)}{n.text.length > 72 ? '…' : ''}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <button
        type="button"
        className="danger-btn"
        onClick={() => { deleteThought(thought.id); onClose(); }}
      >
        Remove from map
      </button>
    </aside>
  );
}
