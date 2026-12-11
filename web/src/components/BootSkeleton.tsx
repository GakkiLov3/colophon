export function BootSkeleton() {
  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">
          <span className="dot" />
          Colophon
        </div>
      </header>
      <div className="body">
        <nav className="side">
          {[72, 64, 88, 70].map((width, index) => (
            <div key={index} className="skeleton" style={{ height: 34, width, marginBottom: 8, borderRadius: 9 }} />
          ))}
        </nav>
        <main className="main">
          <div className="skeleton" style={{ height: 26, width: 120, marginBottom: 12 }} />
          <div className="skeleton" style={{ height: 14, width: 280, marginBottom: 26 }} />
          {[0, 1, 2].map((index) => (
            <div className="card" key={index}>
              <div className="skeleton" style={{ height: 14, width: 90, marginBottom: 14 }} />
              <div className="skeleton" style={{ height: 18, width: "70%", marginBottom: 10 }} />
              <div className="skeleton" style={{ height: 12, width: "45%" }} />
            </div>
          ))}
        </main>
      </div>
    </div>
  );
}
