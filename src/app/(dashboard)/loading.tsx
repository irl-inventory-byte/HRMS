// Shown instantly when a menu item is clicked, while the page's data loads.
export default function Loading() {
  return (
    <div aria-busy="true" aria-label="Loading">
      <div className="skeleton" style={{ height: 28, width: 240, marginBottom: 20 }} />
      <div className="tiles" style={{ marginTop: 16 }}>
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="skeleton" style={{ height: 84 }} />
        ))}
      </div>
      <div className="skeleton" style={{ height: 320, marginTop: 20 }} />
    </div>
  );
}
