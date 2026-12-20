import type { ProjectArt } from "@/lib/data";

/**
 * Deterministic ASCII artwork for project tiles (raybytes-style). Each motif
 * is a density field over the tile; densities map onto a character ramp.
 * Rendered at build time — no JS ships to the browser for this.
 *
 * Coordinates: u ∈ [0, A] (A = visual aspect ratio of the grid), v ∈ [0, 1].
 * A monospace glyph is ~0.6 as wide as it is tall, so A = cols * 0.6 / rows.
 */
const RAMP = " .:-=+*#%@";

type Field = (u: number, v: number, A: number, col: number) => number;

const clamp = (x: number) => Math.max(0, Math.min(1, x));

function hash(i: number, j: number) {
  const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453;
  return s - Math.floor(s);
}

/** Waveform / equalizer — Keychain Music Controller */
const wave: Field = (u, v, A, col) => {
  const x = u / A;
  const amp =
    0.1 + 0.34 * Math.abs(Math.sin(x * 11 + 0.5) * Math.sin(x * 3.1 + 0.3)) + 0.04 * Math.sin(x * 47);
  const d = Math.abs(v - 0.5);
  let dens = clamp((amp - d) * 7);
  if (col % 3 === 2) dens *= 0.12; // gaps between bars
  return dens;
};

/** Coffee cup with rising steam — Hey Vital */
const cup: Field = (u, v, A) => {
  const cx = A / 2 - 0.08;
  let dens = 0;
  // body: tapered toward the base
  if (v > 0.47 && v < 0.86) {
    const t = (v - 0.47) / 0.39;
    const half = 0.26 - 0.07 * t;
    const dx = u - cx;
    if (Math.abs(dx) < half) {
      // light from the right: denser on the left edge
      dens = 0.45 + 0.45 * clamp((-dx / half + 1) / 2) + (v < 0.5 ? 0.3 : 0);
    }
  }
  // handle: right half of a ring
  const hx = u - (cx + 0.25);
  const hy = v - 0.63;
  const hr = Math.sqrt(hx * hx * 1.0 + hy * hy * 1.4);
  if (hx > -0.02 && Math.abs(hr - 0.095) < 0.032) dens = Math.max(dens, 0.85);
  // saucer
  const sx = (u - cx) / 0.46;
  const sy = (v - 0.9) / 0.035;
  if (sx * sx + sy * sy < 1) dens = Math.max(dens, 0.9);
  // steam: three wavy strands
  if (v > 0.06 && v < 0.43) {
    for (let k = 0; k < 3; k++) {
      const x0 = cx + (k - 1) * 0.13;
      const xs = x0 + 0.04 * Math.sin(v * 17 + k * 2.1);
      const fade = 0.35 + ((v - 0.06) / 0.37) * 0.55;
      dens = Math.max(dens, clamp(1 - Math.abs(u - xs) * 20) * fade);
    }
  }
  return dens;
};

/** Sun over a louvred canopy — Robert Street Park */
const sun: Field = (u, v, A) => {
  let dens = 0;
  const sx = u - A * 0.74;
  const sy = v - 0.26;
  const d = Math.sqrt(sx * sx + sy * sy);
  const r = 0.14;
  if (d < r) dens = 1;
  else {
    const ang = Math.atan2(sy, sx);
    const rays = 0.55 + 0.45 * Math.cos(ang * 14);
    dens = clamp(0.7 - (d - r) * 3.4) * rays;
  }
  // louvre slats
  if (v > 0.55 && v < 0.84 && u > 0.1 && u < A - 0.1) {
    const f = ((v - 0.55) / 0.1) % 1;
    if (f < 0.4) dens = Math.max(dens, 0.82);
  }
  // posts
  for (const px of [0.2, A - 0.2]) {
    if (Math.abs(u - px) < 0.025 && v > 0.56 && v < 0.97) dens = Math.max(dens, 0.95);
  }
  // shade on the ground
  if (v > 0.9 && u > 0.1 && u < A - 0.1) dens = Math.max(dens, 0.32);
  return dens;
};

/** Blueprint grid — fallback */
const grid: Field = (u, v) => {
  const gx = (u / 0.12) % 1;
  const gy = (v / 0.12) % 1;
  return gx < 0.12 || gy < 0.12 ? 0.35 : 0;
};

const FIELDS: Record<ProjectArt, Field> = { wave, cup, sun, grid };

function render(art: ProjectArt, cols: number, rows: number) {
  const field = FIELDS[art];
  const A = (cols * 0.6) / rows;
  const lines: { text: string; strong: boolean }[][] = [];

  for (let j = 0; j < rows; j++) {
    const runs: { text: string; strong: boolean }[] = [];
    for (let i = 0; i < cols; i++) {
      const u = ((i + 0.5) / cols) * A;
      const v = (j + 0.5) / rows;
      let dens = field(u, v, A, i);
      dens = clamp(dens * (0.82 + 0.3 * hash(i, j)));
      if (dens < 0.04 && hash(j, i) > 0.965) dens = 0.12; // sparse dust
      const ch = RAMP[Math.min(RAMP.length - 1, Math.floor(dens * RAMP.length))];
      const strong = dens > 0.8;
      const last = runs[runs.length - 1];
      if (last && last.strong === strong) last.text += ch;
      else runs.push({ text: ch, strong });
    }
    lines.push(runs);
  }
  return lines;
}

export default function AsciiArt({
  art,
  cols,
  rows,
}: {
  art: ProjectArt;
  cols: number;
  rows: number;
}) {
  const lines = render(art, cols, rows);
  return (
    <pre
      className="ascii-art"
      aria-hidden="true"
      style={{ "--cols": cols, "--rows": rows } as React.CSSProperties}
    >
      {lines.map((runs, j) => (
        <span key={j} className="ascii-line">
          {runs.map((r, k) => (r.strong ? <b key={k}>{r.text}</b> : r.text))}
          {"\n"}
        </span>
      ))}
    </pre>
  );
}
