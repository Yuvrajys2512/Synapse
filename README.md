# Synapse

A thought-capture app that turns raw notes into a 3D mind map. Type a thought, and Synapse tags it, classifies it, links it to related thoughts and places it in a force-directed graph you can fly around.

## Features

- **Instant capture.** Press `/` from anywhere and start typing.
- **Auto-classification.** Each thought gets a domain (AI/ML, Writing, Business, Design, Physics, Health, Learning, Life) and a type (idea, question, task…). Local pattern rules do this with no API key; an LLM refines it when you add one.
- **Links by similarity.** Related thoughts are connected automatically (`utils/similarity.js`).
- **3D mind map.** `react-force-graph-3d` renders the graph. Click a node to see its details and neighbours.
- **AI cluster insights.** With a Groq key, Synapse names your clusters and points out themes across them (`utils/graphAI.js`).
- **Triage mode.** Go through new thoughts one at a time.
- **Local-first.** Everything is stored in your browser's localStorage, with export and import from Settings. API keys you add in Settings stay in the browser.

## Run it

```bash
npm install
npm run dev
```

Open the URL Vite prints. To turn on the AI features, add a Groq or Anthropic API key in Settings.

## Stack

React 19, Vite, three.js, react-force-graph-3d
