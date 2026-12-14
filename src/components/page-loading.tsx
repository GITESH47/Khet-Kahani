export default function Loading() {
  return <section className="container section" role="status" aria-label="Loading page">
    <p><span className="locale-hi">पेज खुल रहा है…</span><span className="locale-en">Loading page…</span></p>
    <div className="card-grid motion-safe:animate-pulse" aria-hidden="true">
      {[0, 1, 2].map((index) => <div key={index} className="h-40 rounded-xl bg-forest/10" />)}
    </div>
  </section>;
}
