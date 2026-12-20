import type { Project } from "@/lib/data";

/**
 * Project thumbnail. Renders the real image when `project.image` is set,
 * otherwise generates a deterministic on-theme gradient placeholder from the
 * title — so every entry has a visual anchor (kylemcdonald.net style) even
 * before real screenshots exist. Hover zoom is handled by the parent `.group`.
 */
function hashHue(str: string): number {
  let h = 0;
  for (let i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) % 360;
  return h;
}

function initials(title: string): string {
  const words = title.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return "?";
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return (words[0][0] + words[1][0]).toUpperCase();
}

export default function ProjectThumb({ project }: { project: Project }) {
  const real = project.image && project.image.trim() !== "";

  return (
    <div
      className="relative overflow-hidden rounded-lg shrink-0"
      style={{
        width: "100%",
        aspectRatio: "16 / 10",
        border: "1px solid var(--border)",
        background: "var(--card)",
      }}
    >
      {real ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={project.image}
          alt={project.title}
          loading="lazy"
          className="thumb-img"
          style={{ width: "100%", height: "100%", objectFit: "cover" }}
        />
      ) : (
        <GeneratedThumb title={project.title} year={project.year} />
      )}
      {/* sheen sweep on hover */}
      <span className="thumb-sheen" aria-hidden="true" />
    </div>
  );
}

function GeneratedThumb({ title, year }: { title: string; year: string }) {
  const hue = hashHue(title);
  const c1 = `hsl(${hue}, 42%, 16%)`;
  const c2 = `hsl(${(hue + 40) % 360}, 38%, 9%)`;

  return (
    <div
      className="thumb-img"
      style={{
        width: "100%",
        height: "100%",
        display: "grid",
        placeItems: "center",
        position: "relative",
        background: `radial-gradient(120% 120% at 20% 10%, ${c1}, ${c2} 70%)`,
      }}
    >
      {/* faint blueprint grid */}
      <svg
        width="100%"
        height="100%"
        style={{ position: "absolute", inset: 0, opacity: 0.18 }}
        aria-hidden="true"
      >
        <defs>
          <pattern id={`g-${hue}`} width="22" height="22" patternUnits="userSpaceOnUse">
            <path d="M22 0H0V22" fill="none" stroke="var(--accent)" strokeWidth="0.5" />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill={`url(#g-${hue})`} />
      </svg>
      <span
        style={{
          fontFamily: "var(--font-display)",
          fontWeight: 700,
          fontSize: "1.9rem",
          letterSpacing: "-0.02em",
          color: "var(--foreground)",
          opacity: 0.92,
          position: "relative",
        }}
      >
        {initials(title)}
      </span>
      <span
        style={{
          position: "absolute",
          bottom: 10,
          right: 12,
          fontFamily: "var(--font-mono)",
          fontSize: "0.7rem",
          color: "var(--accent)",
          opacity: 0.8,
        }}
      >
        {year}
      </span>
    </div>
  );
}
