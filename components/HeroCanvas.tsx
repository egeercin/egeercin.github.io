"use client";

import { useEffect, useRef } from "react";

/**
 * Landing-page visual: a slow violet gradient (three drifting light sources)
 * under a field of particles that follow a gentle flow field and link up when
 * they pass close, like a circuit or a small neural net. The pointer pushes
 * particles away and lights the links near it in the signal colour.
 *
 * - Colours come from the CSS variables on .hero, re-read on theme change.
 * - Pauses when scrolled out of view or the tab is hidden.
 * - prefers-reduced-motion: draws one still frame and never animates.
 */

type Particle = { x: number; y: number; vx: number; vy: number; r: number };

function hexToRgb(hex: string): [number, number, number] {
  const h = hex.trim().replace("#", "");
  const full = h.length === 3 ? h.split("").map((c) => c + c).join("") : h;
  const n = parseInt(full, 16);
  if (Number.isNaN(n)) return [167, 139, 250];
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export default function HeroCanvas() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    let w = 0;
    let h = 0;
    let dpr = 1;
    let particles: Particle[] = [];
    let raf = 0;
    let visible = true;
    let t = Math.random() * 1000;
    const pointer = { x: -9999, y: -9999, active: false };

    let theme = {
      fg: [236, 235, 231],
      signal: [167, 139, 250],
      glow: [124, 58, 237],
      glowDeep: [59, 26, 134],
      glowBright: [168, 85, 247],
      light: false,
    };
    const readTheme = () => {
      const cs = getComputedStyle(canvas);
      theme = {
        fg: hexToRgb(cs.getPropertyValue("--foreground") || "#ecebe7"),
        signal: hexToRgb(cs.getPropertyValue("--signal") || "#a78bfa"),
        glow: hexToRgb(cs.getPropertyValue("--glow") || "#7c3aed"),
        glowDeep: hexToRgb(cs.getPropertyValue("--glow-deep") || "#3b1a86"),
        glowBright: hexToRgb(cs.getPropertyValue("--glow-bright") || "#a855f7"),
        light: document.documentElement.classList.contains("light"),
      };
    };

    const seed = () => {
      // density scales with area; capped so the O(n²) link pass stays cheap
      const count = Math.min(150, Math.max(40, Math.round((w * h) / 9000)));
      particles = Array.from({ length: count }, () => ({
        x: Math.random() * w,
        y: Math.random() * h,
        vx: 0,
        vy: 0,
        r: Math.random() * 1.3 + 0.6,
      }));
    };

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = Math.max(1, rect.width);
      h = Math.max(1, rect.height);
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      seed();
      if (reduce.matches) draw(false);
    };

    const rgba = (c: number[], a: number) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;

    const drawGradient = () => {
      const k = theme.light ? 0.55 : 1;

      // three slow light sources orbiting the upper-right of the hero
      const blobs = [
        { x: 0.78 + 0.08 * Math.sin(t * 0.00021), y: 0.3 + 0.1 * Math.cos(t * 0.00017), rad: 0.62, c: theme.glow, a: 0.5 },
        { x: 0.55 + 0.12 * Math.cos(t * 0.00013), y: 0.62 + 0.08 * Math.sin(t * 0.00019), rad: 0.5, c: theme.glowDeep, a: 0.55 },
        { x: 0.92 + 0.05 * Math.sin(t * 0.00027 + 2), y: 0.75 + 0.1 * Math.sin(t * 0.00011), rad: 0.42, c: theme.glowBright, a: 0.32 },
      ];

      ctx.globalCompositeOperation = theme.light ? "multiply" : "lighter";
      for (const bl of blobs) {
        const cx = bl.x * w;
        const cy = bl.y * h;
        const rad = bl.rad * Math.max(w, h);
        const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, rad);
        grad.addColorStop(0, rgba(bl.c, bl.a * k));
        grad.addColorStop(0.45, rgba(bl.c, bl.a * k * 0.35));
        grad.addColorStop(1, rgba(bl.c, 0));
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, w, h);
      }
      ctx.globalCompositeOperation = "source-over";
    };

    const step = () => {
      const speed = 0.32;
      for (const p of particles) {
        // smooth pseudo-noise flow field
        const angle =
          Math.sin(p.x * 0.0042 + t * 0.00031) * 1.6 +
          Math.cos(p.y * 0.0051 - t * 0.00023) * 1.6;
        p.vx += Math.cos(angle) * 0.02;
        p.vy += Math.sin(angle) * 0.02;

        if (pointer.active) {
          const dx = p.x - pointer.x;
          const dy = p.y - pointer.y;
          const d2 = dx * dx + dy * dy;
          if (d2 < 140 * 140 && d2 > 0.01) {
            const f = (1 - Math.sqrt(d2) / 140) * 0.35;
            const d = Math.sqrt(d2);
            p.vx += (dx / d) * f;
            p.vy += (dy / d) * f;
          }
        }

        p.vx *= 0.94;
        p.vy *= 0.94;
        p.x += p.vx * speed * 3;
        p.y += p.vy * speed * 3;

        if (p.x < -10) p.x = w + 10;
        if (p.x > w + 10) p.x = -10;
        if (p.y < -10) p.y = h + 10;
        if (p.y > h + 10) p.y = -10;
      }
    };

    const drawParticles = () => {
      const link = Math.min(120, Math.max(80, w / 11));
      const link2 = link * link;
      const baseA = theme.light ? 0.28 : 0.22;

      ctx.lineWidth = 1;
      for (let i = 0; i < particles.length; i++) {
        const a = particles[i];
        for (let j = i + 1; j < particles.length; j++) {
          const b = particles[j];
          const dx = a.x - b.x;
          const dy = a.y - b.y;
          const d2 = dx * dx + dy * dy;
          if (d2 > link2) continue;
          const strength = 1 - d2 / link2;

          let color = theme.fg;
          let alpha = strength * baseA;
          if (pointer.active) {
            const mx = (a.x + b.x) / 2 - pointer.x;
            const my = (a.y + b.y) / 2 - pointer.y;
            if (mx * mx + my * my < 180 * 180) {
              color = theme.signal;
              alpha = strength * 0.7;
            }
          }
          ctx.strokeStyle = rgba(color, alpha);
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
          ctx.stroke();
        }
      }

      for (const p of particles) {
        ctx.fillStyle = rgba(theme.fg, theme.light ? 0.55 : 0.7);
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }
    };

    function draw(advance: boolean) {
      if (!ctx) return;
      if (advance) step();
      ctx.clearRect(0, 0, w, h);
      drawGradient();
      drawParticles();
    }

    let last = performance.now();
    const loop = (now: number) => {
      t += Math.min(64, now - last);
      last = now;
      draw(true);
      raf = requestAnimationFrame(loop);
    };

    const start = () => {
      if (raf || reduce.matches || !visible || document.hidden) return;
      last = performance.now();
      raf = requestAnimationFrame(loop);
    };
    const stop = () => {
      cancelAnimationFrame(raf);
      raf = 0;
    };

    readTheme();
    resize();
    if (reduce.matches) {
      // settle the field a little so the still frame isn't uniform noise
      for (let i = 0; i < 60; i++) step();
      draw(false);
    } else {
      start();
    }

    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible) start();
      else stop();
    });
    io.observe(canvas);

    const onVisibility = () => (document.hidden ? stop() : start());
    document.addEventListener("visibilitychange", onVisibility);

    const mo = new MutationObserver(() => {
      readTheme();
      if (reduce.matches) draw(false);
    });
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });

    const onMotionChange = () => {
      if (reduce.matches) {
        stop();
        draw(false);
      } else start();
    };
    reduce.addEventListener("change", onMotionChange);

    const host = canvas.parentElement ?? canvas;
    const onMove = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      pointer.x = e.clientX - rect.left;
      pointer.y = e.clientY - rect.top;
      pointer.active = e.pointerType === "mouse";
    };
    const onLeave = () => {
      pointer.active = false;
    };
    host.addEventListener("pointermove", onMove);
    host.addEventListener("pointerleave", onLeave);

    return () => {
      stop();
      ro.disconnect();
      io.disconnect();
      mo.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
      reduce.removeEventListener("change", onMotionChange);
      host.removeEventListener("pointermove", onMove);
      host.removeEventListener("pointerleave", onLeave);
    };
  }, []);

  return <canvas ref={ref} className="hero-canvas" aria-hidden="true" />;
}
