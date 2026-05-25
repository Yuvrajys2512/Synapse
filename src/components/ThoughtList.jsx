import { DOMAIN_COLOR } from '../constants/index.js';

export default function ThoughtList({ thoughts, selectedId, onSelect, onDelete }) {
  if (!thoughts.length) {
    return (
      <div className="thought-list empty">
        <p>No thoughts yet.</p>
        <p className="muted">Dump something above — it becomes a node in your map.</p>
      </div>
    );
  }

  return (
    <ul className="thought-list">
      {thoughts.map(t => (
        <li
          key={t.id}
          className={selectedId === t.id ? 'selected' : ''}
          onClick={() => onSelect(t.id)}
        >
          <span className="list-dot" style={{ background: DOMAIN_COLOR[t.domain] || '#94a3b8' }} />
          <div className="list-body">
            <p>{t.text}</p>
            <span className="list-meta">{t.domain}</span>
          </div>
          <button
            type="button"
            className="list-delete"
            onClick={e => { e.stopPropagation(); onDelete(t.id); }}
            title="Delete"
          >
            ×
          </button>
        </li>
      ))}
    </ul>
  );
}
