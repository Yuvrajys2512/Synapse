import { useState } from 'react';
import { DOMAIN_COLOR, TYPE_ICON } from '../../constants/index.js';

const PRIORITY_COLOR = { high: '#f43f5e', medium: '#fbbf24', low: '#94a3b8' };

function ageInfo(thought) {
  if (thought.done) return null;
  const days = Math.floor((Date.now() - new Date(thought.createdAt).getTime()) / 86400000);
  if (days < 3) return null;
  return { days, cls: days >= 7 ? 'aged-critical' : 'aged-warn' };
}

function fmtTime(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export default function ThoughtCard({ thought, updateThought, deleteThought, index = 0, isExiting = false }) {
  const [editing, setEditing] = useState(false);
  const [editText, setEditText] = useState(thought.text);

  const dc = DOMAIN_COLOR[thought.domain] || DOMAIN_COLOR.General;
  const age = ageInfo(thought);
  const snapDelay = `${Math.min(index, 8) * 38}ms`;

  const classes = [
    'thought-card',
    thought.done ? 'done' : '',
    age?.cls || '',
    isExiting ? 'is-exiting' : '',
  ].filter(Boolean).join(' ');

  function saveEdit() {
    if (editText.trim() && editText.trim() !== thought.text) {
      updateThought(thought.id, { text: editText.trim() });
    }
    setEditing(false);
  }

  function toggleDone(e) {
    if (thought.done) {
      updateThought(thought.id, { done: false, completedAt: null });
    } else {
      updateThought(thought.id, { done: true, completedAt: new Date().toISOString() }, e);
    }
  }

  return (
    <article
      className={classes}
      style={{
        '--dc': dc,
        '--age-factor': age ? Math.min(1, age.days / 14) : 0,
        '--snap-delay': snapDelay,
      }}
    >
      <div className="tc-top">
        <span className="tc-type-icon">{TYPE_ICON[thought.type] || '–'}</span>
        <span className="tc-pill domain-pill">{thought.domain}</span>
        <span className="tc-pill type-pill">{thought.type}</span>
        <span className="tc-pill" style={{ color: PRIORITY_COLOR[thought.priority], borderColor: PRIORITY_COLOR[thought.priority] + '55' }}>
          {thought.priority}
        </span>
        {thought.status === 'pending' && <span className="tc-pill classifying-pill">classifying…</span>}
        {age && <span className={`tc-pill age-pill ${age.cls}`}>{age.days}d old</span>}

        <div className="tc-actions">
          {thought.type === 'task' && (
            <button type="button" className="tc-action-btn" onClick={toggleDone} title={thought.done ? 'Restore' : 'Complete'}>
              {thought.done ? '↩' : '✓'}
            </button>
          )}
          <button type="button" className="tc-action-btn" onClick={() => { setEditText(thought.text); setEditing(e => !e); }} title="Edit">✎</button>
          <button type="button" className="tc-action-btn danger" onClick={() => deleteThought(thought.id)} title="Delete">×</button>
        </div>
      </div>

      <div className="tc-body">
        {editing ? (
          <>
            <textarea
              className="tc-edit-textarea"
              value={editText}
              onChange={e => setEditText(e.target.value)}
              autoFocus
              rows={3}
            />
            <button type="button" className="tc-save-btn" onClick={saveEdit}>Save</button>
          </>
        ) : (
          <p className="tc-text">{thought.text}</p>
        )}
      </div>

      <div className="tc-meta">
        {thought.insight && <span className="tc-insight">{thought.insight}</span>}
        <div className="tc-tags">
          {(thought.tags || []).map(tag => (
            <span key={tag} className="tc-tag">#{tag}</span>
          ))}
        </div>
        <span className="tc-time">{fmtTime(thought.createdAt)}</span>
      </div>
    </article>
  );
}
