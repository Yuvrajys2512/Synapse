import { useState } from 'react';
import { DOMAINS } from '../constants/index.js';
import Header from '../components/Header.jsx';
import CaptureBar from '../components/CaptureBar.jsx';
import SettingsPanel from '../components/SettingsPanel.jsx';
import ThoughtsView from './ThoughtsView.jsx';

export default function MindMapView({ synapse, captureRef }) {
  const [search, setSearch] = useState('');
  const [domF, setDomF] = useState('All');
  const [settingsOpen, setSettingsOpen] = useState(false);

  const allThoughts = synapse.state.thoughts || [];

  function handleCapture(text) {
    synapse.addThought(text);
    setDomF('All');
  }

  function handleExport() {
    const blob = new Blob([synapse.exportData()], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `synapse-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
  }

  return (
    <div className="mind-map-view">
      <Header
        search={search}
        onSearch={setSearch}
        onSettings={() => setSettingsOpen(true)}
        thoughtCount={allThoughts.length}
      />

      <CaptureBar inputRef={captureRef} onCapture={handleCapture} />

      <ThoughtsView
        thoughts={allThoughts}
        updateThought={synapse.updateThought}
        deleteThought={synapse.deleteThought}
        groqKey={synapse.state.groqKey}
        search={search}
        setSearch={setSearch}
        domF={domF}
        setDomF={setDomF}
      />

      <SettingsPanel
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        groqKey={synapse.state.groqKey}
        onGroqKey={synapse.setGroqKey}
        claudeKey={synapse.state.claudeKey}
        onClaudeKey={synapse.setClaudeKey}
        onExport={handleExport}
        onImport={synapse.importData}
        onClear={synapse.clearAll}
      />
    </div>
  );
}
