"use client";

type VTDocument = Document & {
  startViewTransition?: (cb: () => void) => { ready: Promise<void> };
};

/**
 * Text theme switch ("dark  light"), Zikora-style. The active word is driven
 * purely by the `:root.light` CSS so there's no hydration flash. The swap
 * runs inside a View Transition (circle from the cursor) when available.
 */
export default function ThemeToggle() {
  const set = (next: "dark" | "light", e: React.MouseEvent<HTMLButtonElement>) => {
    const root = document.documentElement;
    if (root.classList.contains(next)) return;

    const apply = () => {
      root.classList.remove("light", "dark");
      root.classList.add(next);
      try {
        localStorage.setItem("theme", next);
      } catch {
        /* ignore */
      }
    };

    const doc = document as VTDocument;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (typeof doc.startViewTransition !== "function" || reduced) {
      apply();
      return;
    }
    root.style.setProperty("--x", `${e.clientX}px`);
    root.style.setProperty("--y", `${e.clientY}px`);
    doc.startViewTransition(apply);
  };

  return (
    <div className="theme-switch" role="group" aria-label="Color theme">
      <button type="button" className="theme-opt theme-opt-dark" onClick={(e) => set("dark", e)}>
        dark
      </button>
      <button type="button" className="theme-opt theme-opt-light" onClick={(e) => set("light", e)}>
        light
      </button>
    </div>
  );
}
