import { useState, useMemo, useEffect, useRef } from 'react';
import { DOMAINS, DOMAIN_COLOR, TYPE_OPTS, PRIORITY_OPTS } from '../constants/index.js';
import ThoughtCard from '../components/Thoughts/ThoughtCard.jsx';
import ThoughtGraph from '../components/Thoughts/ThoughtGraph.jsx';
import TriageMode from '../components/Triage/TriageMode.jsx';

export default function ThoughtsView({ thoughts, updateThought, deleteThought, groqKey, search, setSearch, domF, setDomF }) {
  const [typeF, setTypeF] = useState('All');
  const [priF, setPriF] = useState('All');
  const [showDone, setShowDone] = useState(false);
  const [viewMode, setViewMode] = useState('list');
  const [filterVersion, setFilterVersion] = useState(0);
  const [triageOpen, setTriageOpen] = useState(false);
  const [exiting, setExiting] = useState([]);
  const prevVisibleRef = useRef([]);

  const undone = useMemo(() => thoughts.filter(t => !t.done), [thoughts]);
  const done = useMemo(() => thoughts.filter(t => t.done), [thoughts]);

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    return undone
      .filter(t => domF === 'All' || t.domain === domF)
      .filter(t => typeF === 'All' || t.type === typeF)
      .filter(t => priF === 'All' || t.priority === priF)
      .filter(t =>
        !q ||
        [t.text, t.domain, t.insight, ...(t.tags || [])].join(' ').toLowerCase().includes(q)
      )
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  }, [undone, domF, typeF, priF, search]);

  useEffect(() => {
    const prev = prevVisibleRef.current;
    const prevIds = new Set(prev.map(t => t.id));
    const nowIds = new Set(visible.map(t => t.id));
    const leaving = prev.filter(t => !nowIds.has(t.id));
    if (leaving.length) {
      setExiting(e => [...e, ...leaving]);
      setTimeout(() => {
        setExiting(e => e.filter(t => !leaving.find(l => l.id === t.id)));
      }, 400);
    }
    prevVisibleRef.current = visible;
  }, [visible]);

  function handleDomChange(d) {
    setDomF(d);
    setFilterVersion(v => v + 1);
  }

  const showTriage = undone.length >= 3;
  const allVisible = [...visible, ...exiting.filter(t => !visible.find(v => v.id === t.id))];

  return (
    <div className="thoughts-view">
      <div className="tv-toolbar">
        <div className="tv-search-row">
          <input
            className="tv-search"
            type="search"
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search thoughts…"
          />
          <select className="tv-select" value={typeF} onChange={e => { setTypeF(e.target.value); setFilterVersion(v => v + 1); }}>
            {TYPE_OPTS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
          <select className="tv-select" value={priF} onChange={e => { setPriF(e.target.value); setFilterVersion(v => v + 1); }}>
            {PRIORITY_OPTS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
          <div className="tv-view-toggle">
            <button type="button" className={`tv-toggle-btn${viewMode === 'list' ? ' active' : ''}`} onClick={() => setViewMode('list')}>≡ LIST</button>
            <button type="button" className={`tv-toggle-btn${viewMode === 'graph' ? ' active' : ''}`} onClick={() => setViewMode('graph')}>◈ GRAPH</button>
          </div>
        </div>

        <div className="tv-domain-chips">
          {['All', ...DOMAINS].map(d => (
            <button
              key={d}
              type="button"
              className={`chip${domF === d ? ' active' : ''}`}
              style={d !== 'All' && domF === d ? { '--dc': DOMAIN_COLOR[d] } : {}}
              onClick={() => handleDomChange(d)}
            >
              {d}
            </button>
          ))}
          {showTriage && (
            <button type="button" className="chip triage-trigger" onClick={() => setTriageOpen(true)}>
              ⚡ Triage
            </button>
          )}
        </div>
      </div>

      {viewMode === 'graph' ? (
        <div className="tv-graph-area">
          <ThoughtGraph
            thoughts={thoughts}
            updateThought={updateThought}
            deleteThought={deleteThought}
            groqKey={groqKey}
          />
        </div>
      ) : (
        <div className="tv-list-area">
          {visible.length === 0 && exiting.length === 0 ? (
            <div className="tv-empty">
              <p>No thoughts yet.</p>
              <p className="tv-empty-hint">Press <kbd>/</kbd> to capture one.</p>
            </div>
          ) : (
            <div className="tv-cards">
              {allVisible.map((t, i) => (
                <ThoughtCard
                  key={`${t.id}-${filterVersion}`}
                  thought={t}
                  updateThought={updateThought}
                  deleteThought={deleteThought}
                  index={visible.indexOf(t) >= 0 ? visible.indexOf(t) : i}
                  isExiting={!!exiting.find(e => e.id === t.id)}
                />
              ))}
            </div>
          )}

          {done.length > 0 && (
            <div className="tv-archive">
              <button type="button" className="tv-archive-toggle" onClick={() => setShowDone(v => !v)}>
                {showDone ? '▾' : '▸'} Archive ({done.length})
              </button>
              {showDone && (
                <div className="tv-cards">
                  {done.map((t, i) => (
                    <ThoughtCard
                      key={t.id}
                      thought={t}
                      updateThought={updateThought}
                      deleteThought={deleteThought}
                      index={i}
                    />
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {triageOpen && (
        <TriageMode
          thoughts={undone}
          updateThought={updateThought}
          onClose={() => setTriageOpen(false)}
          onStartFocus={() => {}}
        />
      )}
    </div>
  );
}
