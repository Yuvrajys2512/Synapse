import { useRef, useEffect, useState, useCallback } from 'react';
import { DOMAIN_COLOR, EDGE_THRESHOLD } from '../../constants/index.js';
import { computeRelationships } from '../../utils/similarity.js';
import { analyzeGraphClusters, analyzeNodeSynthesis } from '../../utils/graphAI.js';

const K_REPULSE = 1600;
const K_SPRING = 0.055;
const K_CENTER = 0.012;
const DAMPING = 0.86;
const MIN_DIST = 38;
const REST_MIN = 45;
const REST_SPAN = 75;

function nodeRadius(p) { return p === 'high' ? 11 : p === 'medium' ? 9 : 7; }
function nodeMass(t) { return (t.priority === 'high' ? 2.4 : t.priority === 'medium' ? 1.3 : 0.65); }

function hexToRgb(hex) {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return `${r},${g},${b}`;
}

function seedLayout(n, W, H) {
  const nodes = Array.from({ length: n }, (_, i) => {
    const angle = (2 * Math.PI * i) / n;
    const r = Math.min(W, H) * 0.3;
    return { x: W / 2 + r * Math.cos(angle), y: H / 2 + r * Math.sin(angle), vx: 0, vy: 0 };
  });
  return nodes;
}

function runPhysics(nodes, edges, W, H, steps = 1) {
  for (let s = 0; s < steps; s++) {
    const n = nodes.length;
    const ax = new Float64Array(n);
    const ay = new Float64Array(n);

    for (let i = 0; i < n; i++) {
      for (let j = i + 1; j < n; j++) {
        const dx = nodes[j].x - nodes[i].x;
        const dy = nodes[j].y - nodes[i].y;
        const dist = Math.max(Math.sqrt(dx * dx + dy * dy), MIN_DIST);
        const f = K_REPULSE / (dist * dist * dist) * dist;
        const mi = nodes[i].mass || 1, mj = nodes[j].mass || 1;
        ax[i] -= f * dx / mi; ay[i] -= f * dy / mi;
        ax[j] += f * dx / mj; ay[j] += f * dy / mj;
      }
    }

    for (const { i, j, strength } of edges) {
      const dx = nodes[j].x - nodes[i].x;
      const dy = nodes[j].y - nodes[i].y;
      const dist = Math.max(Math.sqrt(dx * dx + dy * dy), 1);
      const rest = REST_MIN + (1 - strength) * REST_SPAN;
      const f = K_SPRING * (dist - rest);
      const mi = nodes[i].mass || 1, mj = nodes[j].mass || 1;
      ax[i] += f * dx / dist / mi; ay[i] += f * dy / dist / mi;
      ax[j] -= f * dx / dist / mj; ay[j] -= f * dy / dist / mj;
    }

    for (let i = 0; i < n; i++) {
      ax[i] -= K_CENTER * (nodes[i].x - W / 2) / (nodes[i].mass || 1);
      ay[i] -= K_CENTER * (nodes[i].y - H / 2) / (nodes[i].mass || 1);
      nodes[i].vx = (nodes[i].vx + ax[i]) * DAMPING;
      nodes[i].vy = (nodes[i].vy + ay[i]) * DAMPING;
      nodes[i].x += nodes[i].vx;
      nodes[i].y += nodes[i].vy;
    }
  }
}

export default function ThoughtGraph({ thoughts, updateThought, deleteThought, groqKey }) {
  const canvasRef = useRef(null);
  const nodesRef = useRef([]);
  const camRef = useRef({ x: 0, y: 0, z: 1 });
  const draggingRef = useRef(null);
  const pointerRef = useRef(null);
  const rafRef = useRef(null);
  const tRef = useRef(0);
  const edgesRef = useRef([]);
  const matrixRef = useRef(null);
  const clustersRef = useRef(null);
  const particlesRef = useRef([]);

  const [selectedId, setSelectedId] = useState(null);
  const [synthesis, setSynthesis] = useState('');
  const [synthLoading, setSynthLoading] = useState(false);

  const selectedThought = thoughts.find(t => t.id === selectedId) || null;

  const toScreen = useCallback((wx, wy) => {
    const c = canvasRef.current;
    if (!c) return { sx: 0, sy: 0 };
    const W = c.width, H = c.height;
    const { x, y, z } = camRef.current;
    return {
      sx: (wx - W / 2 - x) / z + W / 2,
      sy: (wy - H / 2 - y) / z + H / 2,
    };
  }, []);

  const toWorld = useCallback((sx, sy) => {
    const c = canvasRef.current;
    if (!c) return { wx: 0, wy: 0 };
    const W = c.width, H = c.height;
    const { x, y, z } = camRef.current;
    return {
      wx: (sx - W / 2) * z + W / 2 + x,
      wy: (sy - H / 2) * z + H / 2 + y,
    };
  }, []);

  function zoomAt(sx, sy, factor) {
    const c = canvasRef.current; if (!c) return;
    const W = c.width, H = c.height;
    const cam = camRef.current;
    const newZ = Math.min(5, Math.max(0.15, cam.z * factor));
    const scale = newZ / cam.z;
    cam.x = sx - W / 2 - (sx - W / 2 - cam.x) * scale;
    cam.y = sy - H / 2 - (sy - H / 2 - cam.y) * scale;
    cam.z = newZ;
  }

  function fitCamera() {
    const c = canvasRef.current; if (!c || !nodesRef.current.length) return;
    const W = c.width, H = c.height;
    const xs = nodesRef.current.map(n => n.x);
    const ys = nodesRef.current.map(n => n.y);
    const minX = Math.min(...xs), maxX = Math.max(...xs);
    const minY = Math.min(...ys), maxY = Math.max(...ys);
    const bw = maxX - minX + 120, bh = maxY - minY + 120;
    const z = Math.min(5, Math.max(0.15, Math.min(W / bw, H / bh)));
    camRef.current = {
      x: (minX + maxX) / 2 - W / 2,
      y: (minY + maxY) / 2 - H / 2,
      z,
    };
  }

  useEffect(() => {
    const c = canvasRef.current; if (!c) return;
    const W = c.offsetWidth, H = c.offsetHeight;
    c.width = W; c.height = H;

    const n = thoughts.length;
    const matrix = computeRelationships(thoughts);
    matrixRef.current = matrix;

    const edges = [];
    for (let i = 0; i < n; i++) {
      for (let j = i + 1; j < n; j++) {
        const score = matrix[i * n + j];
        if (score >= EDGE_THRESHOLD) edges.push({ i, j, strength: score });
      }
    }
    edgesRef.current = edges;

    const degrees = new Array(n).fill(0);
    for (const { i, j } of edges) { degrees[i]++; degrees[j]++; }

    nodesRef.current = seedLayout(n, W, H).map((node, idx) => ({
      ...node,
      mass: nodeMass(thoughts[idx]) + 0.38 * degrees[idx],
      phase: Math.random() * Math.PI * 2,
    }));

    runPhysics(nodesRef.current, edges, W, H, 300);
    fitCamera();

    const particles = [];
    for (const { i, j, strength } of edges) {
      const count = strength > 0.65 ? 3 : strength > 0.35 ? 2 : 1;
      for (let k = 0; k < count; k++) {
        particles.push({ i, j, t: Math.random(), speed: 0.001 + strength * 0.0018 });
      }
    }
    particlesRef.current = particles;

    if (groqKey) {
      analyzeGraphClusters(thoughts, groqKey).then(clusters => {
        clustersRef.current = clusters;
      });
    }
  }, [thoughts, groqKey]);

  useEffect(() => {
    if (!selectedThought || !groqKey) { setSynthesis(''); return; }
    setSynthLoading(true);
    setSynthesis('');
    const n = thoughts.length;
    const matrix = matrixRef.current;
    if (!matrix) { setSynthLoading(false); return; }
    const idx = thoughts.indexOf(selectedThought);
    const related = thoughts
      .map((t, i) => ({ t, score: matrix[idx * n + i] }))
      .filter(({ t, score }) => t.id !== selectedThought.id && score >= EDGE_THRESHOLD)
      .sort((a, b) => b.score - a.score)
      .slice(0, 4)
      .map(({ t }) => t);
    analyzeNodeSynthesis(selectedThought, related, groqKey).then(text => {
      setSynthesis(text || '');
      setSynthLoading(false);
    });
  }, [selectedId, groqKey]);

  useEffect(() => {
    const c = canvasRef.current; if (!c) return;
    const ctx = c.getContext('2d');

    function frame() {
      tRef.current += 1;
      const t = tRef.current;
      const W = c.width, H = c.height;
      const { x: cx, y: cy, z: cz } = camRef.current;
      const nodes = nodesRef.current;
      const edges = edgesRef.current;
      const n = thoughts.length;

      if (draggingRef.current == null) {
        runPhysics(nodes, edges, W, H, 1);
      } else {
        const di = draggingRef.current;
        for (let i = 0; i < n; i++) {
          if (i === di) continue;
          const dx = nodes[i].x - nodes[di].x;
          const dy = nodes[i].y - nodes[di].y;
          const dist = Math.max(Math.sqrt(dx * dx + dy * dy), MIN_DIST);
          const f = K_REPULSE / (dist * dist * dist) * dist;
          nodes[i].vx = ((nodes[i].vx || 0) - f * dx / (nodes[i].mass || 1)) * DAMPING;
          nodes[i].vy = ((nodes[i].vy || 0) - f * dy / (nodes[i].mass || 1)) * DAMPING;
          nodes[i].x += nodes[i].vx;
          nodes[i].y += nodes[i].vy;
        }
      }

      function wx2s(wx) { return (wx - W / 2 - cx) / cz + W / 2; }
      function wy2s(wy) { return (wy - H / 2 - cy) / cz + H / 2; }

      ctx.clearRect(0, 0, W, H);

      const clusters = clustersRef.current || [];
      for (const cluster of clusters) {
        const clusterNodes = cluster.ids
          .map(id => { const idx = thoughts.findIndex(t => t.id === id); return idx >= 0 ? nodes[idx] : null; })
          .filter(Boolean);
        if (!clusterNodes.length) continue;
        const cx2 = clusterNodes.reduce((s, n) => s + n.x, 0) / clusterNodes.length;
        const cy2 = clusterNodes.reduce((s, n) => s + n.y, 0) / clusterNodes.length;
        const maxR = clusterNodes.reduce((m, nd) => {
          const d = Math.sqrt((nd.x - cx2) ** 2 + (nd.y - cy2) ** 2);
          return Math.max(m, d + 30);
        }, 40);
        const sx2 = wx2s(cx2), sy2 = wy2s(cy2);
        const sr = maxR / cz;
        const pulse = 1 + 0.04 * Math.sin(t * 0.015);
        const grad = ctx.createRadialGradient(sx2, sy2, 0, sx2, sy2, sr * pulse);
        grad.addColorStop(0, 'rgba(0,217,177,0.07)');
        grad.addColorStop(1, 'rgba(0,217,177,0)');
        ctx.beginPath();
        ctx.arc(sx2, sy2, sr * pulse, 0, Math.PI * 2);
        ctx.fillStyle = grad;
        ctx.fill();
        ctx.font = `${11 / cz}px DM Sans, sans-serif`;
        ctx.fillStyle = 'rgba(0,217,177,0.5)';
        ctx.textAlign = 'center';
        ctx.fillText(cluster.label, sx2, sy2 - sr * pulse - 6 / cz);
      }

      for (const { i, j, strength } of edges) {
        const ni = nodes[i], nj = nodes[j];
        const sx1 = wx2s(ni.x), sy1 = wy2s(ni.y);
        const sx2 = wx2s(nj.x), sy2 = wy2s(nj.y);
        const ci = DOMAIN_COLOR[thoughts[i].domain] || '#94a3b8';
        const cj = DOMAIN_COLOR[thoughts[j].domain] || '#94a3b8';

        const dx = nj.x - ni.x, dy = nj.y - ni.y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        const rest = REST_MIN + (1 - strength) * REST_SPAN;
        const tension = Math.max(0, (dist - rest) / rest);

        const grad = ctx.createLinearGradient(sx1, sy1, sx2, sy2);
        grad.addColorStop(0, ci + Math.round((0.2 + strength * 0.4 + tension * 0.3) * 255).toString(16).padStart(2, '0'));
        grad.addColorStop(1, cj + Math.round((0.2 + strength * 0.4 + tension * 0.3) * 255).toString(16).padStart(2, '0'));

        ctx.beginPath();
        ctx.moveTo(sx1, sy1);
        ctx.lineTo(sx2, sy2);
        ctx.strokeStyle = grad;
        ctx.lineWidth = (0.5 + strength * 1.5) / cz;
        if (tension > 0.3) ctx.shadowBlur = tension * 8 / cz, ctx.shadowColor = ci;
        ctx.stroke();
        ctx.shadowBlur = 0;
      }

      for (const p of particlesRef.current) {
        p.t = (p.t + p.speed) % 1;
        const { i, j } = p;
        if (i >= nodes.length || j >= nodes.length) continue;
        const ni = nodes[i], nj = nodes[j];
        const px = ni.x + (nj.x - ni.x) * p.t;
        const py = ni.y + (nj.y - ni.y) * p.t;
        const spx = wx2s(px), spy = wy2s(py);
        const col = DOMAIN_COLOR[thoughts[i].domain] || '#00d9b1';
        ctx.beginPath();
        ctx.arc(spx, spy, 2 / cz, 0, Math.PI * 2);
        ctx.fillStyle = col;
        ctx.shadowBlur = 6 / cz;
        ctx.shadowColor = col;
        ctx.fill();
        ctx.shadowBlur = 0;
      }

      for (let idx = 0; idx < n; idx++) {
        const nd = nodes[idx];
        const th = thoughts[idx];
        const sx = wx2s(nd.x), sy = wy2s(nd.y);
        const dc = DOMAIN_COLOR[th.domain] || '#94a3b8';
        const rgb = hexToRgb(dc);
        const breathe = 1 + 0.10 * Math.sin(t * 0.022 + (nd.phase || 0));
        const baseR = nodeRadius(th.priority);
        const r = baseR * breathe / cz;
        const speed = Math.sqrt((nd.vx || 0) ** 2 + (nd.vy || 0) ** 2);
        const speedGlow = Math.min(1, speed * 0.15);

        const halo = ctx.createRadialGradient(sx, sy, r * 0.5, sx, sy, r * 2.5);
        halo.addColorStop(0, `rgba(${rgb},${0.25 + speedGlow * 0.3})`);
        halo.addColorStop(1, `rgba(${rgb},0)`);
        ctx.beginPath();
        ctx.arc(sx, sy, r * 2.5, 0, Math.PI * 2);
        ctx.fillStyle = halo;
        ctx.fill();

        ctx.beginPath();
        ctx.arc(sx, sy, r, 0, Math.PI * 2);
        ctx.fillStyle = dc;
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.2)';
        ctx.lineWidth = 1 / cz;
        ctx.stroke();

        if (th.id === selectedId) {
          const pulse = 1 + 0.15 * Math.sin(t * 0.06);
          ctx.beginPath();
          ctx.arc(sx, sy, r * 2 * pulse, 0, Math.PI * 2);
          ctx.strokeStyle = dc;
          ctx.lineWidth = 1.5 / cz;
          ctx.stroke();
        }

        if (th.priority === 'high') {
          ctx.beginPath();
          ctx.arc(sx - r * 0.5, sy - r * 0.5, 3 / cz, 0, Math.PI * 2);
          ctx.fillStyle = '#f43f5e';
          ctx.fill();
        }

        const label = (th.insight || th.text).slice(0, 34);
        ctx.font = `${Math.min(12, 12 / cz)}px DM Sans, sans-serif`;
        ctx.fillStyle = `rgba(234,234,240,${th.done ? 0.35 : 0.85})`;
        ctx.textAlign = 'left';
        ctx.fillText(label, sx + r + 5 / cz, sy + 4 / cz);
      }

      rafRef.current = requestAnimationFrame(frame);
    }

    rafRef.current = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(rafRef.current);
  }, [thoughts, selectedId]);

  useEffect(() => {
    const c = canvasRef.current; if (!c) return;

    function getHitNode(sx, sy) {
      const { z } = camRef.current;
      const { wx, wy } = toWorld(sx, sy);
      let best = -1, bestDist = 30 / z;
      for (let i = 0; i < nodesRef.current.length; i++) {
        const nd = nodesRef.current[i];
        const d = Math.sqrt((nd.x - wx) ** 2 + (nd.y - wy) ** 2);
        if (d < bestDist) { best = i; bestDist = d; }
      }
      return best;
    }

    let panStart = null, panCam = null;
    let dragNodeIdx = -1;
    let pointerDown = { x: 0, y: 0, time: 0 };

    function onMouseDown(e) {
      const sx = e.offsetX, sy = e.offsetY;
      pointerDown = { x: sx, y: sy, time: Date.now() };
      const hit = getHitNode(sx, sy);
      if (hit >= 0) {
        dragNodeIdx = hit;
        draggingRef.current = hit;
      } else {
        panStart = { x: sx, y: sy };
        panCam = { ...camRef.current };
      }
    }

    function onMouseMove(e) {
      const sx = e.offsetX, sy = e.offsetY;
      if (dragNodeIdx >= 0) {
        const { wx, wy } = toWorld(sx, sy);
        nodesRef.current[dragNodeIdx].x = wx;
        nodesRef.current[dragNodeIdx].y = wy;
        nodesRef.current[dragNodeIdx].vx = 0;
        nodesRef.current[dragNodeIdx].vy = 0;
      } else if (panStart) {
        camRef.current.x = panCam.x - (sx - panStart.x) * camRef.current.z;
        camRef.current.y = panCam.y - (sy - panStart.y) * camRef.current.z;
      }
    }

    function onMouseUp(e) {
      const sx = e.offsetX, sy = e.offsetY;
      const moved = Math.sqrt((sx - pointerDown.x) ** 2 + (sy - pointerDown.y) ** 2);
      const duration = Date.now() - pointerDown.time;

      if (dragNodeIdx >= 0) {
        const nd = nodesRef.current[dragNodeIdx];
        nd.vx = (nd.vx || 0) * 0.45;
        nd.vy = (nd.vy || 0) * 0.45;
        if (moved < 8 && duration < 300) {
          const id = thoughts[dragNodeIdx]?.id;
          setSelectedId(prev => prev === id ? null : id);
        }
        draggingRef.current = null;
        dragNodeIdx = -1;
      }
      panStart = null;
    }

    function onWheel(e) {
      e.preventDefault();
      zoomAt(e.offsetX, e.offsetY, e.deltaY < 0 ? 1.1 : 0.9);
    }

    let touches = [];
    let pinchStart = null;

    function onTouchStart(e) {
      e.preventDefault();
      touches = [...e.touches];
      if (e.touches.length === 1) {
        const t = e.touches[0];
        const rect = c.getBoundingClientRect();
        const sx = t.clientX - rect.left, sy = t.clientY - rect.top;
        pointerDown = { x: sx, y: sy, time: Date.now() };
        const hit = getHitNode(sx, sy);
        if (hit >= 0) { dragNodeIdx = hit; draggingRef.current = hit; }
        else { panStart = { x: sx, y: sy }; panCam = { ...camRef.current }; }
      } else if (e.touches.length === 2) {
        const dx = e.touches[0].clientX - e.touches[1].clientX;
        const dy = e.touches[0].clientY - e.touches[1].clientY;
        pinchStart = { dist: Math.sqrt(dx * dx + dy * dy), z: camRef.current.z };
        dragNodeIdx = -1; draggingRef.current = null; panStart = null;
      }
    }

    function onTouchMove(e) {
      e.preventDefault();
      if (e.touches.length === 1 && e.touches[0]) {
        const rect = c.getBoundingClientRect();
        const sx = e.touches[0].clientX - rect.left, sy = e.touches[0].clientY - rect.top;
        onMouseMove({ offsetX: sx, offsetY: sy });
      } else if (e.touches.length === 2 && pinchStart) {
        const dx = e.touches[0].clientX - e.touches[1].clientX;
        const dy = e.touches[0].clientY - e.touches[1].clientY;
        const dist = Math.sqrt(dx * dx + dy * dy);
        const mx = (e.touches[0].clientX + e.touches[1].clientX) / 2;
        const my = (e.touches[0].clientY + e.touches[1].clientY) / 2;
        const rect = c.getBoundingClientRect();
        const newZ = Math.min(5, Math.max(0.15, pinchStart.z * (dist / pinchStart.dist)));
        const scale = newZ / camRef.current.z;
        const W = c.width, H = c.height;
        const sx2 = mx - rect.left, sy2 = my - rect.top;
        camRef.current.x = sx2 - W / 2 - (sx2 - W / 2 - camRef.current.x) * scale;
        camRef.current.y = sy2 - H / 2 - (sy2 - H / 2 - camRef.current.y) * scale;
        camRef.current.z = newZ;
      }
    }

    function onTouchEnd(e) {
      const rect = c.getBoundingClientRect();
      const lastTouch = e.changedTouches[0];
      if (lastTouch) {
        const sx = lastTouch.clientX - rect.left, sy = lastTouch.clientY - rect.top;
        onMouseUp({ offsetX: sx, offsetY: sy });
      }
      touches = [];
      pinchStart = null;
    }

    c.addEventListener('mousedown', onMouseDown);
    c.addEventListener('mousemove', onMouseMove);
    c.addEventListener('mouseup', onMouseUp);
    c.addEventListener('wheel', onWheel, { passive: false });
    c.addEventListener('touchstart', onTouchStart, { passive: false });
    c.addEventListener('touchmove', onTouchMove, { passive: false });
    c.addEventListener('touchend', onTouchEnd);

    return () => {
      c.removeEventListener('mousedown', onMouseDown);
      c.removeEventListener('mousemove', onMouseMove);
      c.removeEventListener('mouseup', onMouseUp);
      c.removeEventListener('wheel', onWheel);
      c.removeEventListener('touchstart', onTouchStart);
      c.removeEventListener('touchmove', onTouchMove);
      c.removeEventListener('touchend', onTouchEnd);
    };
  }, [thoughts, toWorld]);

  const connectedThoughts = selectedThought ? (() => {
    const n = thoughts.length;
    const matrix = matrixRef.current;
    if (!matrix) return [];
    const idx = thoughts.indexOf(selectedThought);
    return thoughts
      .map((t, i) => ({ t, score: matrix[idx * n + i] }))
      .filter(({ t, score }) => t.id !== selectedThought.id && score >= EDGE_THRESHOLD)
      .sort((a, b) => b.score - a.score)
      .slice(0, 5);
  })() : [];

  const edgeCount = edgesRef.current.length;

  return (
    <div className="thought-graph-wrap">
      <canvas ref={canvasRef} className="thought-graph-canvas" />

      <div className="tg-stats">
        <span>{thoughts.length} nodes · {edgeCount} edges</span>
        <span className="tg-hint">drag · scroll zoom · click select</span>
        {groqKey && <span className="tg-ai-badge">AI ✓</span>}
      </div>

      {selectedThought && (
        <div className="tg-detail-panel">
          <div className="tg-detail-header">
            <div className="tg-pills">
              <span className="tc-pill domain-pill" style={{ '--dc': DOMAIN_COLOR[selectedThought.domain] || '#94a3b8' }}>
                {selectedThought.domain}
              </span>
              <span className="tc-pill type-pill">{selectedThought.type}</span>
              <span className="tc-pill">{selectedThought.priority}</span>
            </div>
            <button type="button" className="tg-close-btn" onClick={() => setSelectedId(null)}>×</button>
          </div>

          <p className="tg-detail-text">{selectedThought.text}</p>
          {selectedThought.insight && <p className="tg-detail-insight">{selectedThought.insight}</p>}

          {(selectedThought.tags || []).length > 0 && (
            <div className="tc-tags">
              {selectedThought.tags.map(tag => <span key={tag} className="tc-tag">#{tag}</span>)}
            </div>
          )}

          {connectedThoughts.length > 0 && (
            <div className="tg-connected">
              <div className="tg-section-label">CONNECTED THOUGHTS</div>
              <ul>
                {connectedThoughts.map(({ t, score }) => (
                  <li key={t.id}>
                    <button type="button" className="tg-neighbor-btn" onClick={() => setSelectedId(t.id)}>
                      {t.text.slice(0, 60)}
                    </button>
                    <div className="tg-sim-bar">
                      <div className="tg-sim-fill" style={{ width: `${score * 100}%` }} />
                    </div>
                    <span className="tg-sim-pct">{Math.round(score * 100)}%</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {groqKey && (
            <div className="tg-synthesis">
              <div className="tg-section-label">AI SYNTHESIS</div>
              {synthLoading ? <span className="tg-synth-loading">Analyzing…</span>
                : synthesis ? <p>{synthesis}</p>
                : <span className="tg-synth-empty">Select a connected node to synthesize.</span>}
            </div>
          )}

          <div className="tg-detail-actions">
            <button
              type="button"
              className="tg-action-btn"
              onClick={() => updateThought(selectedThought.id, { done: !selectedThought.done, completedAt: selectedThought.done ? null : new Date().toISOString() })}
            >
              {selectedThought.done ? 'Restore' : 'Done'}
            </button>
            <button
              type="button"
              className="tg-action-btn danger"
              onClick={() => { deleteThought(selectedThought.id); setSelectedId(null); }}
            >
              Delete
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
