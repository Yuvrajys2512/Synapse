export const STORAGE_KEY = 'synapse-v1';

export const DOMAINS = ['AI/ML', 'Writing', 'Business', 'Design', 'Physics', 'Health', 'Learning', 'Life', 'General'];

export const DOMAIN_COLOR = {
  'AI/ML': '#00d9b1',
  Writing: '#a78bfa',
  Business: '#fbbf24',
  Design: '#f472b6',
  Physics: '#60a5fa',
  Health: '#4ade80',
  Learning: '#fb923c',
  Life: '#e879f9',
  General: '#94a3b8',
  Sorting: '#64748b',
};

export const EDGE_THRESHOLD = 0.18;

export const TYPE_OPTS = [
  { value: 'All', label: 'All Types' },
  { value: 'idea', label: 'Idea' },
  { value: 'task', label: 'Task' },
  { value: 'question', label: 'Question' },
  { value: 'insight', label: 'Insight' },
  { value: 'note', label: 'Note' },
];

export const PRIORITY_OPTS = [
  { value: 'All', label: 'All Priorities' },
  { value: 'high', label: 'High' },
  { value: 'medium', label: 'Medium' },
  { value: 'low', label: 'Low' },
];

export const TYPE_ICON = {
  idea: '◆',
  task: '◻',
  question: '?',
  insight: '◉',
  note: '–',
};
