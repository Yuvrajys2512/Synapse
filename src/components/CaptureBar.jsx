import { useState, useRef } from 'react';

export default function CaptureBar({ onCapture, inputRef }) {
  const [text, setText] = useState('');
  const [focused, setFocused] = useState(false);

  function submit(e) {
    e?.preventDefault();
    if (!text.trim()) return;
    onCapture(text);
    setText('');
    setFocused(false);
  }

  return (
    <form
      className={`capture-bar${focused ? ' expanded' : ''}`}
      onSubmit={submit}
    >
      <textarea
        ref={inputRef}
        value={text}
        onChange={e => setText(e.target.value)}
        onFocus={() => setFocused(true)}
        onBlur={() => !text && setFocused(false)}
        onKeyDown={e => {
          if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) submit(e);
        }}
        placeholder="Dump a thought, idea, question, or insight…"
        rows={focused ? 3 : 1}
      />
      <button type="submit" className="capture-submit" disabled={!text.trim()}>
        Add to map
      </button>
    </form>
  );
}
