import { DOMAINS } from '../constants/index.js';

const DOMAIN_PATTERNS = [
  [/model|agent|llm|prompt|neural|gpt|claude|embedding|token|fine.?tun|ai\b|ml\b|deep.?learn|transforme/i, 'AI/ML'],
  [/write|essay|story|blog|draft|poem|novel|script|copy|content|narrative/i, 'Writing'],
  [/startup|revenue|customer|market|business|saas|monetiz|b2b|sales|growth|enterprise|product.market/i, 'Business'],
  [/layout|ui\b|ux\b|brand|visual|design|figma|prototype|typography|color.palette|wireframe/i, 'Design'],
  [/physics|quantum|energy|entropy|gravity|equation|math|calculus|theorem|formula/i, 'Physics'],
  [/gym|sleep|diet|health|workout|exercise|nutrition|meditat|mental.health|stress|habit/i, 'Health'],
  [/learn|course|book|study|tutorial|skill|lecture|read|practice|master|educati/i, 'Learning'],
  [/life|family|friend|relationship|feel|emotion|goal|value|purpose|personal|journal/i, 'Life'],
];

const TYPE_PATTERNS = [
  [/\?$|\bwhy\b|\bhow\b|\bwhat if\b|\bshould i\b|\bwonder\b|\bcurious\b/i, 'question'],
  [/\btodo\b|\btask\b|\bbuild\b|\bship\b|\bfix\b|\bfinish\b|\bremember to\b|\bneed to\b|\bshould\b/i, 'task'],
  [/\bidea\b|\bmaybe\b|\bconcept\b|\bwhat if\b|\bcould be\b|\bpossibly\b|\bproposal\b/i, 'idea'],
  [/\binsight\b|\brealized\b|\bdiscovered\b|\blearned\b|\bpattern\b|\bprinciple\b|\btruth\b/i, 'insight'],
];

const PRIORITY_PATTERNS = [
  [/urgent|asap|deadline|critical|immediately|today|now\b|blocker/i, 'high'],
  [/soon|next week|this week|important|priority/i, 'medium'],
];

export function localClassify(text) {
  const lc = text.toLowerCase();

  let domain = 'General';
  for (const [re, d] of DOMAIN_PATTERNS) {
    if (re.test(lc)) { domain = d; break; }
  }

  let type = 'note';
  for (const [re, t] of TYPE_PATTERNS) {
    if (re.test(lc)) { type = t; break; }
  }

  let priority = 'low';
  for (const [re, p] of PRIORITY_PATTERNS) {
    if (re.test(lc)) { priority = p; break; }
  }
  if (priority === 'low' && text.length > 80) priority = 'medium';

  const words = text.replace(/[^\w\s]/g, ' ').split(/\s+/)
    .filter(w => w.length > 4)
    .map(w => w.toLowerCase());
  const tags = [...new Set(words.slice(0, 2))];

  const insightWords = text.trim().split(/\s+/).slice(0, 8).join(' ');
  const insight = insightWords.length > 40 ? insightWords.slice(0, 40) + '…' : insightWords;

  return { domain, type, insight, priority, tags };
}

const VALID_DOMAINS = new Set([...DOMAINS, 'Sorting']);
const VALID_TYPES = new Set(['idea', 'task', 'question', 'insight', 'note']);
const VALID_PRIORITIES = new Set(['high', 'medium', 'low']);

export async function classifyWithClaude(text, apiKey) {
  if (!apiKey) return { ...localClassify(text), status: 'local' };

  const fallback = localClassify(text);

  try {
    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
        'anthropic-dangerous-direct-browser-access': 'true',
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        model: 'claude-sonnet-4-6',
        max_tokens: 220,
        messages: [{
          role: 'user',
          content: `Classify this thought. Return ONLY valid JSON with these exact keys:
{"domain":"one of AI/ML|Writing|Business|Design|Physics|Health|Learning|Life|General","type":"idea|task|question|insight|note","insight":"≤8 word summary","priority":"high|medium|low","tags":["tag1","tag2"]}

Thought: ${text.slice(0, 300)}`,
        }],
      }),
    });

    if (!res.ok) throw new Error(`Claude ${res.status}`);
    const data = await res.json();
    const raw = data.content?.[0]?.text || '';
    const match = raw.match(/\{[\s\S]*\}/);
    if (!match) throw new Error('no JSON');
    const parsed = JSON.parse(match[0]);

    return {
      domain: VALID_DOMAINS.has(parsed.domain) ? parsed.domain : fallback.domain,
      type: VALID_TYPES.has(parsed.type) ? parsed.type : fallback.type,
      insight: typeof parsed.insight === 'string' && parsed.insight ? parsed.insight.slice(0, 60) : fallback.insight,
      priority: VALID_PRIORITIES.has(parsed.priority) ? parsed.priority : fallback.priority,
      tags: Array.isArray(parsed.tags) ? parsed.tags.slice(0, 2) : fallback.tags,
      status: 'ready',
    };
  } catch {
    return { ...fallback, status: 'local' };
  }
}
