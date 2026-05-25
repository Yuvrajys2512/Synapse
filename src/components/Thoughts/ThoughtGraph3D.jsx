import { useMemo, useRef, useState, useEffect, useCallback } from 'react';
import ForceGraph3D from 'react-force-graph-3d';
import { DOMAIN_COLOR, EDGE_THRESHOLD } from '../../constants/index.js';
import { buildGraphLinks } from '../../utils/similarity.js';
import { analyzeGraphClusters, analyzeNodeSynthesis } from '../../utils/graphAI.js';
import NodeDetailPanel from './NodeDetailPanel.jsx';

const CLUSTER_COLORS = ['#8b5cf6', '#06b6d4', '#f59e0b', '#10b981', '#f43f5e'];

function dimColor(hex, factor = 0.35) {
  if (!hex?.startsWith('#') || hex.length < 7) return '#3f3f4a';
  const r = Math.round(parseInt(hex.slice(1, 3), 16) * factor);
  const g = Math.round(parseInt(hex.slice(3, 5), 16) * factor);
  const b = Math.round(parseInt(hex.slice(5, 7), 16) * factor);
  return `rgb(${r},${g},${b})`;
}

export default function ThoughtGraph3D({
  thoughts,
  highlightDomain = null,
  updateThought,
  deleteThought,
  groqKey,
  selectedId,
  onSelectId,
}) {
  const fgRef = useRef();
  const [clusters, setClusters] = useState(null);
  const [clusterLoading, setClusterLoading] = useState(false);
  const [synthesis, setSynthesis] = useState(null);

  const links = useMemo(() => buildGraphLinks(thoughts, EDGE_THRESHOLD), [thoughts]);
  const linkCountById = useMemo(() => {
    const c = {};
    for (const l of links) {
      c[l.source] = (c[l.source] || 0) + 1;
      c[l.target] = (c[l.target] || 0) + 1;
    }
    return c;
  }, [links]);

  const clusterMap = useMemo(() => {
    const m = {};
    if (!clusters) return m;
    clusters.forEach((cl, i) => {
      cl.ids.forEach(id => {
        m[id] = { color: CLUSTER_COLORS[i % CLUSTER_COLORS.length], label: cl.label };
      });
    });
    return m;
  }, [clusters]);

  const graphData = useMemo(() => ({
    nodes: thoughts.map(t => {
      const cl = clusterMap[t.id];
      const degree = linkCountById[t.id] || 0;
      const base = cl?.color || DOMAIN_COLOR[t.domain] || '#94a3b8';
      const dimmed = highlightDomain && t.domain !== highlightDomain;
      return {
        id: t.id,
        name: t.text.slice(0, 32) + (t.text.length > 32 ? '…' : ''),
        val: dimmed ? 1 : 1.5 + degree * 0.6,
        color: dimmed ? dimColor(base) : base,
        thought: t,
      };
    }),
    links: links.map(l => ({
      ...l,
      color: `rgba(139, 92, 246, ${0.12 + l.strength * 0.55})`,
    })),
  }), [thoughts, links, clusterMap, linkCountById, highlightDomain]);

  useEffect(() => {
    if (!groqKey || thoughts.length < 3) {
      setClusters(null);
      return;
    }
    const t = setTimeout(async () => {
      setClusterLoading(true);
      setClusters(await analyzeGraphClusters(thoughts, groqKey));
      setClusterLoading(false);
    }, 1000);
    return () => clearTimeout(t);
  }, [groqKey, thoughts.map(t => t.id).join(',')]);

  const selected = thoughts.find(t => t.id === selectedId) || null;
  const neighbors = useMemo(() => {
    if (!selectedId) return [];
    return thoughts.filter(t => {
      if (t.id === selectedId) return false;
      return links.some(l => {
        const s = l.source;
        const tg = l.target;
        return (s === selectedId && tg === t.id) || (tg === selectedId && s === t.id);
      });
    });
  }, [selectedId, thoughts, links]);

  useEffect(() => {
    if (!selected || !groqKey) {
      setSynthesis(null);
      return;
    }
    let cancelled = false;
    analyzeNodeSynthesis(selected, neighbors, groqKey).then(text => {
      if (!cancelled) setSynthesis(text);
    });
    return () => { cancelled = true; };
  }, [selectedId, groqKey, neighbors.map(n => n.id).join(',')]);

  const handleNodeClick = useCallback(node => {
    onSelectId(node.id);
  }, [onSelectId]);

  const handleNodeDragEnd = useCallback(node => {
    node.fx = node.x;
    node.fy = node.y;
    node.fz = node.z;
    updateThought(node.id, {
      pinned: true,
      graphPos: { x: node.x, y: node.y, z: node.z },
    });
  }, [updateThought]);

  useEffect(() => {
    for (const n of graphData.nodes) {
      const t = n.thought;
      if (t.pinned && t.graphPos) {
        n.fx = t.graphPos.x;
        n.fy = t.graphPos.y;
        n.fz = t.graphPos.z;
      }
    }
  }, [graphData]);

  const clusterCount = clusters?.length || 0;

  return (
    <div className="graph-3d-wrap">
      <div className="graph-stats-overlay">
        <span>{thoughts.length} nodes · {links.length} links · {clusterLoading ? '…' : clusterCount} clusters</span>
        <span className="graph-hint">drag · scroll · tap</span>
      </div>

      {clusters?.length > 0 && (
        <div className="graph-clusters-hud">
          {clusters.map((c, i) => (
            <div key={i} className="cluster-chip" style={{ borderColor: CLUSTER_COLORS[i % CLUSTER_COLORS.length] }}>
              <strong>{c.label}</strong>
              <span>{c.insight}</span>
            </div>
          ))}
        </div>
      )}

      {!groqKey && thoughts.length >= 3 && (
        <div className="graph-clusters-hud muted-hud">Optional: add Groq key in settings for AI cluster names</div>
      )}

      {thoughts.length === 0 ? (
        <div className="graph-empty">
          <p>Your mind map is empty</p>
          <p className="muted">Capture a thought above — it will appear here as a node.</p>
        </div>
      ) : (
        <ForceGraph3D
          key={thoughts.map(t => t.id).join('-') || 'empty'}
          ref={fgRef}
          graphData={graphData}
          nodeLabel="name"
          nodeColor={n => n.color}
          nodeVal={n => n.val}
          linkWidth={l => 0.4 + (l.strength || 0.2) * 2.5}
          linkOpacity={0.65}
          linkColor={l => l.color}
          onNodeClick={handleNodeClick}
          onNodeDragEnd={handleNodeDragEnd}
          onBackgroundClick={() => onSelectId(null)}
          backgroundColor="rgba(0,0,0,0)"
          showNavInfo={false}
          warmupTicks={100}
          cooldownTicks={120}
        />
      )}

      {selected && (
        <NodeDetailPanel
          thought={selected}
          neighbors={neighbors}
          synthesis={synthesis}
          updateThought={updateThought}
          deleteThought={deleteThought}
          onClose={() => onSelectId(null)}
          onSelectNeighbor={onSelectId}
        />
      )}
    </div>
  );
}
