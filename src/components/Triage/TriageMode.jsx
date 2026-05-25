import { useState, useEffect, useRef, useCallback } from 'react';
import { DOMAIN_COLOR } from '../../constants/index.js';

function CountdownRing({ timeLeft, total = 8 }) {
  const r = 22;
  const circ = 2 * Math.PI * r;
  const progress = circ * (1 - timeLeft / total);
  const color = timeLeft <= 3 ? '#f43f5e' : '#00d9b1';
  return (
    <svg width={56} height={56} className="triage-ring">
      <circle cx={28} cy={28} r={r} fill="none" stroke="rgba(255,255,255,0.1)" strokeWidth={3} />
      <circle
        cx={28} cy={28} r={r}
        fill="none"
        stroke={color}
        strokeWidth={3}
        strokeDasharray={circ}
        strokeDashoffset={progress}
        strokeLinecap="round"
        transform="rotate(-90 28 28)"
        style={{ transition: 'stroke-dashoffset 1s linear, stroke 0.3s' }}
      />
      <text x={28} y={33} textAnchor="middle" fill={color} fontSize={14} fontWeight={700}>{timeLeft}</text>
    </svg>
  );
}

function TriageComplete({ stats, onClose }) {
  return (
    <div className="triage-complete">
      <div className="triage-complete-inner">
        <h2>Triage done</h2>
        <div className="triage-stats">
          <div className="triage-stat"><span>{stats.kept}</span>Kept</div>
          <div className="triage-stat"><span>{stats.archived}</span>Archived</div>
          <div className="triage-stat"><span>{stats.focused}</span>Focused</div>
        </div>
        <button type="button" className="triage-back-btn" onClick={onClose}>Back to Stream</button>
      </div>
    </div>
  );
}

export default function TriageMode({ thoughts, updateThought, onClose, onStartFocus }) {
  const queue = thoughts.filter(t => !t.done);
  const [index, setIndex] = useState(0);
  const [phase, setPhase] = useState('idle');
  const [timeLeft, setTimeLeft] = useState(8);
  const [stats, setStats] = useState({ kept: 0, archived: 0, focused: 0 });
  const timerRef = useRef(null);

  const current = queue[index];
  const dc = current ? (DOMAIN_COLOR[current.domain] || DOMAIN_COLOR.General) : '#00d9b1';

  const advance = useCallback(() => {
    setIndex(i => i + 1);
    setPhase('idle');
    setTimeLeft(8);
  }, []);

  const exit = useCallback((direction, cb) => {
    setPhase(direction);
    clearInterval(timerRef.current);
    setTimeout(() => { cb(); advance(); }, 360);
  }, [advance]);

  const handleKeep = useCallback(() => {
    setStats(s => ({ ...s, kept: s.kept + 1 }));
    exit('exit-right', () => {});
  }, [exit]);

  const handleArchive = useCallback(() => {
    if (!current) return;
    updateThought(current.id, { done: true, completedAt: new Date().toISOString() });
    setStats(s => ({ ...s, archived: s.archived + 1 }));
    exit('exit-left', () => {});
  }, [current, updateThought, exit]);

  const handleFocus = useCallback(() => {
    if (!current) return;
    updateThought(current.id, { priority: 'high' });
    setStats(s => ({ ...s, focused: s.focused + 1 }));
    exit('exit-up', () => {
      setTimeout(() => { onClose(); onStartFocus?.(); }, 50);
    });
  }, [current, updateThought, exit, onClose, onStartFocus]);

  useEffect(() => {
    if (index >= queue.length) return;
    setTimeLeft(8);
    clearInterval(timerRef.current);
    timerRef.current = setInterval(() => {
      setTimeLeft(t => {
        if (t <= 1) { clearInterval(timerRef.current); handleKeep(); return 0; }
        return t - 1;
      });
    }, 1000);
    return () => clearInterval(timerRef.current);
  }, [index, queue.length]);

  useEffect(() => {
    function onKey(e) {
      if (['INPUT', 'TEXTAREA'].includes(document.activeElement?.tagName)) return;
      if (e.key === 'Escape') { onClose(); return; }
      if (index >= queue.length) return;
      if (e.key === 'd' || e.key === 'ArrowRight') handleKeep();
      if (e.key === 'a' || e.key === 'ArrowLeft') handleArchive();
      if (e.key === 'w' || e.key === 'ArrowUp') handleFocus();
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [index, queue.length, handleKeep, handleArchive, handleFocus, onClose]);

  if (index >= queue.length) {
    return (
      <div className="triage-backdrop">
        <TriageComplete stats={stats} onClose={onClose} />
      </div>
    );
  }

  const progressPct = queue.length > 0 ? (index / queue.length) * 100 : 0;

  return (
    <div className="triage-backdrop">
      <div className="triage-progress-bar">
        <div className="triage-progress-fill" style={{ width: `${progressPct}%`, background: dc }} />
      </div>

      <div className="triage-header">
        <span className="triage-count">{index + 1} / {queue.length}</span>
        <button type="button" className="triage-close-btn" onClick={onClose}>×</button>
      </div>

      <div className="triage-arena">
        <div className={`triage-card triage-${phase === 'idle' ? 'enter' : phase}`}>
          <div className="triage-card-domain" style={{ color: dc, borderColor: dc + '55' }}>
            {current.domain}
          </div>
          <p className="triage-card-text">{current.text}</p>
          {current.insight && <p className="triage-card-insight">{current.insight}</p>}
          <div className="triage-card-tags">
            {(current.tags || []).map(t => <span key={t} className="triage-tag">#{t}</span>)}
          </div>
        </div>

        <div className="triage-timer">
          <CountdownRing timeLeft={timeLeft} />
        </div>
      </div>

      <div className="triage-actions">
        <button type="button" className="triage-btn archive" onClick={handleArchive} title="Archive (A / ←)">
          <span className="triage-btn-icon">✕</span>
          <span>Archive</span>
          <kbd>A</kbd>
        </button>
        <button type="button" className="triage-btn focus" onClick={handleFocus} title="Focus (W / ↑)">
          <span className="triage-btn-icon">↑</span>
          <span>Focus</span>
          <kbd>W</kbd>
        </button>
        <button type="button" className="triage-btn keep" onClick={handleKeep} title="Keep (D / →)">
          <span className="triage-btn-icon">→</span>
          <span>Keep</span>
          <kbd>D</kbd>
        </button>
      </div>

      <p className="triage-hint">← archive · ↑ focus · → keep · Esc exit</p>
    </div>
  );
}
