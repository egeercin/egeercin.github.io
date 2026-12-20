"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { siteConfig } from "@/lib/data";

const ROLES = [
  "ECE @ University of Toronto",
  "building PCBs & neural nets",
  "quant-curious",
  "a dreamer who ships",
];

export default function Hero() {
  const [roleIndex, setRoleIndex] = useState(0);
  const [text, setText] = useState("");
  const [deleting, setDeleting] = useState(false);

  // Typewriter cycle through ROLES
  useEffect(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const full = ROLES[roleIndex];

    if (reduced) {
      setText(full);
      return;
    }

    let timeout: ReturnType<typeof setTimeout>;
    if (!deleting && text === full) {
      timeout = setTimeout(() => setDeleting(true), 1800);
    } else if (deleting && text === "") {
      setDeleting(false);
      setRoleIndex((i) => (i + 1) % ROLES.length);
    } else {
      timeout = setTimeout(
        () => {
          setText((prev) =>
            deleting ? full.slice(0, prev.length - 1) : full.slice(0, prev.length + 1)
          );
        },
        deleting ? 35 : 65
      );
    }
    return () => clearTimeout(timeout);
  }, [text, deleting, roleIndex]);

  const nameWords = siteConfig.name.split(" ");

  return (
    <section className="relative mb-24 pt-10">
      {/* Floating accent orbs */}
      <div
        className="orb"
        style={{
          width: 280,
          height: 280,
          top: -80,
          left: -60,
          background: "radial-gradient(circle, rgba(201,169,110,0.22), transparent 70%)",
          animation: "float1 9s ease-in-out infinite",
        }}
      />
      <div
        className="orb"
        style={{
          width: 220,
          height: 220,
          top: 20,
          right: -40,
          background: "radial-gradient(circle, rgba(120,140,200,0.16), transparent 70%)",
          animation: "float2 11s ease-in-out infinite",
        }}
      />

      <div className="hero-grid relative" style={{ zIndex: 2 }}>
       <div className="hero-text">
        <p
          className="eyebrow mb-6 fade-up fade-up-1"
          style={{ display: "inline-flex", alignItems: "center", gap: "0.5rem" }}
        >
          <span
            style={{
              width: 6,
              height: 6,
              borderRadius: "50%",
              background: "var(--accent)",
              display: "inline-block",
              boxShadow: "0 0 10px var(--accent)",
            }}
          />
          {siteConfig.location}
        </p>

        {/* Name — per-word rise reveal with shimmer */}
        <h1
          className="mb-2"
          style={{
            fontSize: "clamp(2.6rem, 8vw, 4.6rem)",
            fontWeight: 700,
            lineHeight: 1.02,
            letterSpacing: "-0.035em",
          }}
        >
          {nameWords.map((word, i) => (
            <span key={word} className="reveal-line" style={{ display: "inline-block", marginRight: "0.25em" }}>
              <span
                style={{
                  display: "inline-block",
                  transform: "translateY(110%)",
                  background:
                    "linear-gradient(100deg, var(--foreground) 30%, var(--accent) 50%, var(--foreground) 70%)",
                  backgroundSize: "200% auto",
                  WebkitBackgroundClip: "text",
                  backgroundClip: "text",
                  WebkitTextFillColor: "transparent",
                  animation: `wordRise 0.9s var(--ease) ${0.5 + i * 0.12}s forwards, shimmer 6s linear infinite`,
                }}
              >
                {word}
              </span>
            </span>
          ))}
        </h1>

        {/* Rotating role line */}
        <p
          className="fade-up fade-up-3"
          style={{
            fontFamily: "var(--font-mono)",
            fontSize: "0.95rem",
            color: "var(--accent)",
            minHeight: "1.5rem",
            marginBottom: "1.5rem",
          }}
        >
          {text}
          <span className="caret">&nbsp;</span>
        </p>

        <p
          className="fade-up fade-up-4"
          style={{
            fontSize: "1.05rem",
            lineHeight: 1.7,
            color: "var(--muted-strong)",
            maxWidth: "34rem",
            marginBottom: "2rem",
          }}
        >
          I build things — from PCB circuits to neural networks. Drawn to AI,
          quantitative systems, hardware, and the shape of ideas. This is where I
          keep my work, my writing, and what I&apos;m currently into.
        </p>

        <div className="flex items-center gap-4 fade-up fade-up-5">
          <Link href="/work" className="btn btn-primary" data-magnetic>
            View Work <span>→</span>
          </Link>
          <Link href="/about" className="btn btn-ghost" data-magnetic>
            About me
          </Link>
        </div>
       </div>

        {/* Portrait */}
        <div className="hero-portrait fade-up fade-up-3">
          <div className="portrait group">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/images/profile.png" alt="Ege Ercin" className="thumb-img" />
            <span className="thumb-sheen" aria-hidden="true" />
          </div>
          <span className="portrait-ring" aria-hidden="true" />
        </div>
      </div>
    </section>
  );
}
