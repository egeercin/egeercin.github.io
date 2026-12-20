/**
 * Visitor globe (MapMyVisitors) at the foot of every page. It lives in the
 * root layout, so one visit loads and counts it once. The sandbox has no
 * allow-same-origin: the widget runs code sent by its server, and this keeps
 * that code away from the site itself.
 */
export default function VisitorGlobe() {
  return (
    <footer className="visitor-globe">
      <iframe
        src="/visitors.html"
        title="Map of visitors to this site"
        width={180}
        height={176}
        sandbox="allow-scripts allow-popups allow-popups-to-escape-sandbox"
      />
    </footer>
  );
}
