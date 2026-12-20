"use client";

/**
 * Re-mounts on every route change, so each page gets a gentle enter animation.
 * Kept opacity-only (see .route-fade) so it composes cleanly with the
 * per-section [data-reveal] stagger rather than fighting it.
 */
export default function Template({ children }: { children: React.ReactNode }) {
  return <div className="route-fade">{children}</div>;
}
