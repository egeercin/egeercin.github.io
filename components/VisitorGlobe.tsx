/**
 * Visitor globe (MapMyVisitors) at the foot of the home page. It counts home
 * page visits only. The sandbox allows scripts and nothing else: the widget
 * runs code sent by its server, and this keeps that code away from the site
 * itself and stops it opening links.
 */
export default function VisitorGlobe() {
  return (
    <div className="visitor-globe">
      <iframe
        src="/visitors.html"
        title="Map of visitors to this site"
        width={180}
        height={176}
        sandbox="allow-scripts"
      />
    </div>
  );
}
