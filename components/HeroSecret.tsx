"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState } from "react";
import s from "./HeroSecret.module.css";

const ArsenalGate = dynamic(() => import("@/components/ArsenalGate"), { ssr: false });

/**
 * The way in to /arsenal. Playing with the hero particles slowly brings up
 * four faint puzzle pieces; joining them opens the login over the particles.
 * /#arsenal opens it directly (keyboard use, and reloads of /arsenal).
 */

const FIRST_AFTER = 5000; // ms of actual play before the first piece
const NEXT_AFTER = 3500; // and between the others
const FADE_IN = 6000;
const REST_OPACITY = 0.5;
const SNAP = 24; // px

// 2×2 jigsaw. Sides are top, right, bottom, left: 1 = tab, -1 = socket, 0 = flat.
const PIECES = [
  { col: 0, row: 0, sides: [0, 1, -1, 0] },
  { col: 1, row: 0, sides: [0, 0, 1, -1] },
  { col: 0, row: 1, sides: [1, -1, 0, 0] },
  { col: 1, row: 1, sides: [-1, 0, 0, 1] },
];
const PAD = 0.28; // room around the unit cell for tabs

/** Outline of a piece on a unit cell. */
function outline(sides: number[]): string {
  // start corner, direction and outward normal of each side, clockwise
  const frames = [
    [0, 0, 1, 0, 0, -1],
    [1, 0, 0, 1, 1, 0],
    [1, 1, -1, 0, 0, 1],
    [0, 1, 0, -1, -1, 0],
  ];
  let d = "M0 0";
  sides.forEach((bump, i) => {
    const [x, y, dx, dy, nx, ny] = frames[i];
    const at = (u: number, n: number) =>
      `${(x + dx * u + nx * n * bump).toFixed(3)} ${(y + dy * u + ny * n * bump).toFixed(3)}`;
    if (bump) {
      d += `L${at(0.38, 0)}C${at(0.43, 0.07)} ${at(0.3, 0.24)} ${at(0.5, 0.24)}`;
      d += `C${at(0.7, 0.24)} ${at(0.57, 0.07)} ${at(0.62, 0)}`;
    }
    d += `L${at(1, 0)}`;
  });
  return `${d}Z`;
}

export default function HeroSecret() {
  const layer = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const close = useCallback(() => {
    setOpen(false);
    // Only cleared here: the router can remount this page right after it opens.
    if (window.location.hash === "#arsenal") {
      window.history.replaceState(null, "", window.location.pathname);
    }
  }, []);

  useEffect(() => {
    const check = () => {
      if (window.location.hash !== "#arsenal") return;
      layer.current?.parentElement?.scrollIntoView({ behavior: "instant" });
      setOpen(true);
    };
    check();
    window.addEventListener("hashchange", check);
    return () => window.removeEventListener("hashchange", check);
  }, []);

  // Clear the headline away while the login is up (see HeroSecret.module.css).
  useEffect(() => {
    const hero = layer.current?.parentElement;
    if (!open || !hero) return;
    hero.setAttribute("data-secret", "");
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    window.addEventListener("keydown", onKey);
    return () => {
      hero.removeAttribute("data-secret");
      window.removeEventListener("keydown", onKey);
    };
  }, [open, close]);

  // The puzzle. Runs outside React state, since it moves every frame.
  useEffect(() => {
    const root = layer.current;
    const hero = root?.parentElement;
    if (open || !root || !hero) return;

    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const els = [...root.querySelectorAll<SVGSVGElement>("svg[data-piece]")];
    const size = hero.clientWidth < 640 ? 42 : 54;

    // Joined pieces share a group; a group has the position of its (0,0) cell,
    // plus the drift it is currently drawn with.
    const groups = PIECES.map((_, i) => ({ x: 0, y: 0, driftX: 0, driftY: 0, phase: i * 1.7 }));
    const groupOf = PIECES.map((_, i) => i);
    const born: (number | null)[] = PIECES.map(() => null);
    const glow = PIECES.map(() => 0);
    let hovered = -1;
    let drag: { group: number; id: number; dx: number; dy: number } | null = null;
    let solvedAt = 0;
    let solvedFrom = { x: 0, y: 0 };
    let played = 0;
    let lastMove = 0;
    let raf = 0;

    const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(Math.max(lo, hi), v));

    /** Keep every piece of a group inside the hero. */
    const contain = (g: number) => {
      const mine = PIECES.filter((_, i) => groupOf[i] === g);
      const cols = mine.map((p) => p.col);
      const rows = mine.map((p) => p.row);
      const edge = size * 0.3;
      groups[g].x = clamp(
        groups[g].x,
        edge - Math.min(...cols) * size,
        hero.clientWidth - edge - (Math.max(...cols) + 1) * size,
      );
      groups[g].y = clamp(
        groups[g].y,
        edge - Math.min(...rows) * size,
        hero.clientHeight - edge - (Math.max(...rows) + 1) * size,
      );
    };

    /** Scatter over the open area above the headline, clear of links. */
    const scatter = () => {
      const box = hero.getBoundingClientRect();
      const text = hero.querySelector(".hero-inner")?.getBoundingClientRect();
      const badge = hero.querySelector(".hero-status")?.getBoundingClientRect();
      const top = (badge ? badge.bottom - box.top : 0) + size * 0.5;
      const bottom = Math.max(top + size * 1.2, (text ? text.top - box.top : box.height) - size * 0.4);
      const slots = [0, 1, 2, 3].sort(() => Math.random() - 0.5);
      PIECES.forEach((p, i) => {
        const x = ((slots[i] + 0.2 + Math.random() * 0.6) / 4) * box.width - size / 2;
        const y = top + Math.random() * Math.max(0, bottom - top - size);
        groups[i].x = x - p.col * size;
        groups[i].y = y - p.row * size;
        contain(i);
      });
    };

    /** Join the dropped group to any neighbour that lines up with it. */
    const snap = (g: number) => {
      PIECES.forEach((a, i) => {
        if (groupOf[i] !== g) return;
        PIECES.forEach((b, j) => {
          const other = groupOf[j];
          const touching = Math.abs(a.col - b.col) + Math.abs(a.row - b.row) === 1;
          if (other === g || !touching || born[j] === null) return;
          // compare where they are drawn, which is what the eye lines up
          const from = groups[g];
          const to = groups[other];
          const offX = to.x + to.driftX - from.x - from.driftX;
          const offY = to.y + to.driftY - from.y - from.driftY;
          if (Math.hypot(offX, offY) > SNAP) return;
          from.x = to.x;
          from.y = to.y;
          groupOf.forEach((k, n) => {
            if (k === other) groupOf[n] = g;
          });
        });
      });
      contain(g);
      if (groupOf.every((k) => k === g)) {
        solvedAt = performance.now();
        solvedFrom = { x: groups[g].x, y: groups[g].y };
        root.dataset.solved = "";
      }
    };

    const frame = (now: number) => {
      const done = solvedAt ? Math.min(1, (now - solvedAt) / (still ? 1 : 900)) : 0;
      if (solvedAt) {
        // glide to the middle, then hand over to the login
        const ease = 1 - (1 - done) ** 3;
        const g = groups[groupOf[0]];
        g.x = solvedFrom.x + (hero.clientWidth / 2 - size - solvedFrom.x) * ease;
        g.y = solvedFrom.y + (hero.clientHeight / 2 - size - solvedFrom.y) * ease;
      }

      PIECES.forEach((p, i) => {
        const since = born[i];
        if (since === null) return;
        const g = groupOf[i];
        const busy = drag?.group === g || (hovered >= 0 && groupOf[hovered] === g);
        glow[i] += ((busy || solvedAt ? 1 : 0) - glow[i]) * 0.12;
        const shown = Math.min(1, (now - since) / FADE_IN);
        const opacity = shown * (REST_OPACITY + (1 - REST_OPACITY) * glow[i]);

        // drifts like the particles; settles while pointed at
        const sway = still ? 0 : 7 * (1 - glow[i]);
        const { x, y, phase } = groups[g];
        const driftX = Math.sin(now * 0.0005 + phase) * sway;
        const driftY = Math.cos(now * 0.0004 + phase) * sway;
        groups[g].driftX = driftX;
        groups[g].driftY = driftY;
        const px = x + p.col * size + driftX;
        const py = y + p.row * size + driftY;

        const el = els[i];
        el.style.transform = `translate(${px - PAD * size}px, ${py - PAD * size}px)`;
        el.style.opacity = String(opacity);
        el.dataset.live = shown > 0.25 ? "true" : "false";
      });

      if (done === 1) {
        setOpen(true);
        return;
      }
      raf = requestAnimationFrame(frame);
    };

    const play = (ms: number) => {
      played += ms;
      PIECES.forEach((_, i) => {
        if (born[i] === null && played >= FIRST_AFTER + i * NEXT_AFTER) {
          if (!raf) {
            scatter();
            raf = requestAnimationFrame(frame);
          }
          born[i] = performance.now();
        }
      });
    };

    const pieceAt = (e: PointerEvent) =>
      els.findIndex((el) => e.target instanceof Node && el.contains(e.target));

    const onMove = (e: PointerEvent) => {
      const now = performance.now();
      // only time spent moving counts; a pause adds next to nothing
      play(Math.min(200, now - lastMove));
      lastMove = now;
      hovered = e.pointerType === "mouse" ? pieceAt(e) : -1;
      if (!drag || drag.id !== e.pointerId) return;
      groups[drag.group].x = e.clientX - drag.dx;
      groups[drag.group].y = e.clientY - drag.dy;
      contain(drag.group);
    };
    const onDown = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") play(700); // taps, as touch drags scroll the page
      const i = pieceAt(e);
      if (i < 0 || drag || solvedAt || e.button !== 0) return;
      e.preventDefault();
      els[i].setPointerCapture(e.pointerId);
      const g = groupOf[i];
      drag = { group: g, id: e.pointerId, dx: e.clientX - groups[g].x, dy: e.clientY - groups[g].y };
    };
    const onUp = (e: PointerEvent) => {
      if (!drag || drag.id !== e.pointerId) return;
      const { group } = drag;
      drag = null;
      snap(group);
    };
    const onLeave = () => {
      hovered = -1;
    };

    // Dragging a piece by touch must not scroll the page. (CSS touch-action has
    // no effect on shapes inside an SVG.)
    const holdPage = (e: TouchEvent) => e.preventDefault();

    const ro = new ResizeObserver(() => {
      if (raf && !solvedAt) new Set(groupOf).forEach(contain);
    });
    ro.observe(hero);
    hero.addEventListener("pointermove", onMove);
    hero.addEventListener("pointerdown", onDown);
    hero.addEventListener("pointerup", onUp);
    hero.addEventListener("pointercancel", onUp);
    hero.addEventListener("pointerleave", onLeave);
    els.forEach((el) => {
      el.addEventListener("touchstart", holdPage, { passive: false });
      el.style.width = el.style.height = `${size * (1 + 2 * PAD)}px`;
    });

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      hero.removeEventListener("pointermove", onMove);
      hero.removeEventListener("pointerdown", onDown);
      hero.removeEventListener("pointerup", onUp);
      hero.removeEventListener("pointercancel", onUp);
      hero.removeEventListener("pointerleave", onLeave);
      delete root.dataset.solved;
      els.forEach((el) => {
        el.removeEventListener("touchstart", holdPage);
        el.style.opacity = "0";
        el.dataset.live = "false";
      });
    };
  }, [open]);

  return (
    <div ref={layer} className={s.layer}>
      {PIECES.map((p, i) => (
        <svg
          key={i}
          data-piece={i}
          aria-hidden="true"
          viewBox={`${-PAD} ${-PAD} ${1 + 2 * PAD} ${1 + 2 * PAD}`}
          className={s.piece}
        >
          <path d={outline(p.sides)} vectorEffect="non-scaling-stroke" />
          {/* corner nodes, like the particles */}
          {[[0, 0], [1, 0], [1, 1], [0, 1]].map(([x, y]) => (
            <circle key={`${x}${y}`} cx={x} cy={y} r={0.03} />
          ))}
        </svg>
      ))}
      {open && (
        <div className={s.login}>
          <ArsenalGate onClose={close} />
        </div>
      )}
    </div>
  );
}
