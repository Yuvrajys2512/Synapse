import { useState, useEffect } from 'react';
import { STORAGE_KEY, DOMAINS } from '../constants/index.js';
import { localClassify, classifyWithClaude } from '../utils/classify.js';

function normalizeThought(t) {
  const local = localClassify(t.text || '');
  return {
    id: t.id || crypto.randomUUID(),
    text: t.text || '',
    domain: t.domain && [...DOMAINS, 'Sorting'].includes(t.domain) ? t.domain : local.domain,
    type: t.type || local.type,
    insight: t.insight || local.insight,
    priority: t.priority || local.priority,
    tags: Array.isArray(t.tags) ? t.tags : local.tags,
    status: t.status || 'ready',
    done: t.done || false,
    createdAt: t.createdAt || new Date().toISOString(),
    completedAt: t.completedAt || null,
    forged: t.forged || false,
  };
}

const SEED = { thoughts: [], groqKey: '', claudeKey: '' };

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const s = JSON.parse(raw);
      return { ...SEED, ...s, thoughts: (s.thoughts || []).map(normalizeThought) };
    }
  } catch { /* ignore */ }
  return SEED;
}

export function useSynapseState() {
  const [state, setState] = useState(loadState);
  const [toasts, setToasts] = useState([]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }, [state]);

  function addToast(msg, type = 'info') {
    const id = crypto.randomUUID();
    setToasts(t => [...t, { id, msg, type }]);
    setTimeout(() => setToasts(t => t.filter(x => x.id !== id)), 2800);
  }

  function addThought(text, forged = false) {
    if (!text.trim()) return;
    const id = crypto.randomUUID();
    const thought = {
      id,
      text: text.trim(),
      domain: 'Sorting',
      type: 'note',
      insight: '',
      priority: 'medium',
      tags: [],
      status: 'pending',
      done: false,
      createdAt: new Date().toISOString(),
      completedAt: null,
      forged,
    };
    setState(p => ({ ...p, thoughts: [thought, ...p.thoughts] }));

    const apiKey = state.claudeKey;
    classifyWithClaude(text.trim(), apiKey).then(result => {
      setState(p => ({
        ...p,
        thoughts: p.thoughts.map(t =>
          t.id === id
            ? { ...t, ...result, tags: result.status === 'local' ? [...result.tags, 'offline'] : result.tags }
            : t
        ),
      }));
    });
  }

  function updateThought(id, patch, _event) {
    setState(p => ({
      ...p,
      thoughts: p.thoughts.map(t =>
        t.id === id ? { ...t, ...patch } : t
      ),
    }));
  }

  function deleteThought(id) {
    setState(p => ({ ...p, thoughts: p.thoughts.filter(t => t.id !== id) }));
    addToast('Thought removed', 'info');
  }

  function setGroqKey(key) {
    setState(p => ({ ...p, groqKey: key }));
  }

  function setClaudeKey(key) {
    setState(p => ({ ...p, claudeKey: key }));
  }

  function importData(json) {
    try {
      const data = typeof json === 'string' ? JSON.parse(json) : json;
      if (Array.isArray(data.thoughts)) {
        setState(p => ({ ...p, thoughts: data.thoughts.map(normalizeThought) }));
        addToast('Data imported', 'success');
      }
    } catch {
      addToast('Invalid backup file', 'error');
    }
  }

  function exportData() {
    return JSON.stringify(state, null, 2);
  }

  function clearAll() {
    if (confirm('Delete all thoughts? This cannot be undone.')) {
      setState(p => ({ ...p, thoughts: [] }));
      addToast('Cleared', 'info');
    }
  }

  return {
    state,
    toasts,
    addThought,
    updateThought,
    deleteThought,
    setGroqKey,
    setClaudeKey,
    importData,
    exportData,
    clearAll,
    addToast,
  };
}
