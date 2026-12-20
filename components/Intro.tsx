"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { siteConfig } from "@/lib/data";

/**
 * Full-screen intro curtain that plays once per session on the landing page.
 * Draws the name + accent bar, then lifts away to reveal the hero.
 * Skipped entirely for reduced-motion users or repeat visits in a session.
 */
export default function Intro() {
  const pathname = usePathname();
  const [show, setShow] = useState(false);
  const [lift, setLift] = useState(false);

  useEffect(() => {
    if (pathname !== "/") return;

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const seen = sessionStorage.getItem("intro-seen");
    if (reduced || seen) return;

    setShow(true);
    document.body.style.overflow = "hidden";

    const liftTimer = setTimeout(() => setLift(true), 1700);
    const doneTimer = setTimeout(() => {
      setShow(false);
      document.body.style.overflow = "";
      sessionStorage.setItem("intro-seen", "1");
    }, 2600);

    return () => {
      clearTimeout(liftTimer);
      clearTimeout(doneTimer);
      document.body.style.overflow = "";
    };
  }, [pathname]);

  if (!show) return null;

  return (
    <div className={`intro ${lift ? "lift" : ""}`} aria-hidden="true">
      <div className="intro-inner">
        <div className="intro-name fade-up fade-up-1">{siteConfig.name}</div>
        <div className="intro-bar" style={{ width: "min(220px, 60vw)" }} />
        <div className="intro-tag fade-up fade-up-3">Builder · Dreamer · Thinker</div>
      </div>
    </div>
  );
}
