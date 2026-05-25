const GROQ_URL = 'https://api.groq.com/openai/v1/chat/completions';
const MODEL = 'llama-3.1-8b-instant';

async function groqCall(groqKey, prompt, maxTokens = 400) {
  const res = await fetch(GROQ_URL, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${groqKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: MODEL,
      messages: [{ role: 'user', content: prompt }],
      max_tokens: maxTokens,
      temperature: 0.5,
    }),
  });
  if (!res.ok) throw new Error(`Groq ${res.status}`);
  const data = await res.json();
  return data.choices[0].message.content.trim();
}

export async function analyzeGraphClusters(thoughts, groqKey) {
  if (!groqKey || thoughts.length < 3) return null;

  const list = thoughts.slice(0, 50).map(t =>
    `[${t.id.slice(-8)}] ${t.domain} — ${(t.text || '').slice(0, 90)}`
  ).join('\n');

  const prompt = `Group these thoughts into 2-4 thematic clusters.
Return ONLY JSON array: [{"label":"2-4 words","ids":["idSuffix"],"insight":"one sentence"}]

Use only the last 8 characters of each id.

Thoughts:
${list}`;

  try {
    const raw = await groqCall(groqKey, prompt, 400);
    const match = raw.match(/\[[\s\S]*?\]/);
    if (!match) return null;
    const clusters = JSON.parse(match[0]);
    return clusters.map(c => ({
      label: c.label,
      insight: c.insight,
      ids: thoughts.filter(t => (c.ids || []).some(sid => t.id.endsWith(sid))).map(t => t.id),
    })).filter(c => c.ids.length > 0);
  } catch {
    return null;
  }
}

export async function analyzeNodeSynthesis(thought, relatedThoughts, groqKey) {
  if (!groqKey || !relatedThoughts.length) return null;

  const related = relatedThoughts.slice(0, 4)
    .map(r => `"${(r.text || '').slice(0, 80)}"`)
    .join('\n');

  const prompt = `In 1-2 sentences, what is the hidden connection between this thought and the related ones? Be sharp and specific.
Main: "${(thought.text || '').slice(0, 120)}"
Related:
${related}`;

  try {
    return await groqCall(groqKey, prompt, 120);
  } catch {
    return null;
  }
}
