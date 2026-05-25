export default function Header({ search, onSearch, onSettings, thoughtCount }) {
  return (
    <header className="synapse-header">
      <div className="synapse-brand">
        <span className="brand-mark">◈</span>
        <div>
          <h1>Synapse</h1>
          <p className="brand-tagline">your thoughts, connected</p>
        </div>
      </div>
      <div className="header-search">
        <input
          type="search"
          value={search}
          onChange={e => onSearch(e.target.value)}
          placeholder="Search thoughts, tags, notes…"
        />
      </div>
      <div className="header-meta">
        <span className="thought-count">{thoughtCount} thoughts</span>
        <button type="button" className="settings-btn" onClick={onSettings} title="Settings">
          ⚙
        </button>
      </div>
    </header>
  );
}
