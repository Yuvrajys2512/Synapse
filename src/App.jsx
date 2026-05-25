import { useRef, useEffect } from 'react';
import { useSynapseState } from './hooks/useSynapseState.js';
import ToastStack from './components/shared/ToastStack.jsx';
import MindMapView from './views/MindMapView.jsx';

export default function App() {
  const synapse = useSynapseState();
  const captureRef = useRef(null);

  useEffect(() => {
    const h = e => {
      if (e.key === '/' && !['INPUT', 'TEXTAREA'].includes(document.activeElement?.tagName)) {
        e.preventDefault();
        captureRef.current?.focus();
      }
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, []);

  return (
    <div className="app">
      <MindMapView synapse={synapse} captureRef={captureRef} />
      <ToastStack toasts={synapse.toasts} />
    </div>
  );
}
