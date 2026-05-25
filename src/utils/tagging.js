import { DOMAINS } from '../constants/index.js';

/** Lightweight local tagging — no API, just colors the graph */
export function inferTags(text) {
  const lc = text.toLowerCase();
  const domain =
    /(model|agent|prompt|llm|ai\b|ml\b|neural|gpt|claude|code|programming)/.test(lc) ? 'AI/ML' :
    /(write|essay|story|blog|draft|poem)/.test(lc) ? 'Writing' :
    /(startup|revenue|customer|market|business|saas)/.test(lc) ? 'Business' :
    /(layout|ui|ux|brand|visual|design)/.test(lc) ? 'Design' :
    /(physics|quantum|energy|math)/.test(lc) ? 'Physics' :
    /(gym|sleep|diet|health|workout)/.test(lc) ? 'Health' :
    /(learn|course|book|study|tutorial)/.test(lc) ? 'Learning' :
    /(life|family|friend|relationship|feel)/.test(lc) ? 'Life' : 'General';

  const words = text.replace(/[^\w\s]/g, '').split(/\s+/).filter(w => w.length > 4);
  const tags = [...new Set(words.slice(0, 3).map(w => w.toLowerCase()))];

  return { domain: DOMAINS.includes(domain) ? domain : 'General', tags };
}
