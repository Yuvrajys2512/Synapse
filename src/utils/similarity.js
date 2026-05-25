const STOPWORDS = new Set([
  'a','an','the','and','or','but','in','on','at','to','for','of','with','by','from','up','about',
  'into','through','during','before','after','above','below','between','out','off','over','under',
  'is','are','was','were','be','been','being','have','has','had','do','does','did','doing',
  'will','would','could','should','may','might','can','need','must','shall',
  'i','me','my','myself','we','our','ours','ourselves','you','your','yours',
  'he','him','his','she','her','hers','it','its','they','them','their','theirs',
  'this','that','these','those','what','which','who','whom','how','when','where','why',
  'all','some','any','few','more','most','other','such','no','not','only','same','so',
  'just','than','too','very','get','got','let','now','then','here','there','once',
  'think','know','want','like','make','take','see','look','come','go','use','find',
  'also','even','still','well','back','way','right','good','new','old','first','last',
]);

function tokenize(str) {
  return str
    .toLowerCase()
    .replace(/[^\w\s]/g, ' ')
    .split(/\s+/)
    .filter(w => w.length > 2 && !STOPWORDS.has(w) && !/^\d+$/.test(w));
}

export function computeRelationships(thoughts) {
  const n = thoughts.length;
  const matrix = new Float32Array(n * n);

  if (n < 2) return matrix;

  const sets = thoughts.map(t => {
    const tokens = tokenize(`${t.text || ''} ${t.insight || ''} ${(t.tags || []).join(' ')}`);
    return new Set(tokens);
  });

  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      const a = sets[i], b = sets[j];
      let inter = 0;
      for (const w of a) if (b.has(w)) inter++;
      const union = a.size + b.size - inter;
      let score = union > 0 ? inter / union : 0;

      if (thoughts[i].domain === thoughts[j].domain && thoughts[i].domain !== 'General') {
        score += 0.18;
      }

      const tagsI = new Set(thoughts[i].tags || []);
      const tagsJ = new Set(thoughts[j].tags || []);
      for (const tag of tagsI) if (tagsJ.has(tag)) score += 0.12;

      const ti = thoughts[i].type, tj = thoughts[j].type;
      if (ti && ti === tj && ti !== 'note') score += 0.06;

      score = Math.min(1, score);
      matrix[i * n + j] = score;
      matrix[j * n + i] = score;
    }
  }

  return matrix;
}

export const EDGE_THRESHOLD = 0.18;

export function getNeighbors(thoughtId, thoughts, links) {
  const ids = new Set();
  for (const l of links) {
    const src = typeof l.source === 'object' ? l.source.id : l.source;
    const tgt = typeof l.target === 'object' ? l.target.id : l.target;
    if (src === thoughtId) ids.add(tgt);
    if (tgt === thoughtId) ids.add(src);
  }
  ids.delete(thoughtId);
  return thoughts.filter(t => ids.has(t.id));
}

export function matrixToLinks(matrix, thoughts) {
  const n = thoughts.length;
  const links = [];
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      const score = matrix[i * n + j];
      if (score >= EDGE_THRESHOLD) {
        links.push({ source: thoughts[i].id, target: thoughts[j].id, strength: score });
      }
    }
  }
  return links;
}
