/** Loading state: blocks in the shape of the page with a soft shimmer (no spinners). */
export default function HomeSkeleton() {
  return (
    <div className="home home-skel" aria-busy="true" aria-label="Loading your route">
      <div className="sk sk-h" />
      <div className="home-grid">
        <div className="home-main"><div className="sk sk-card" /><div className="sk sk-route" /></div>
        <div className="home-side"><div className="sk sk-ticket" /><div className="sk sk-boss" /><div className="sk sk-list" /></div>
      </div>
    </div>
  );
}
