import type { CSSProperties } from "react";
import type { ProjectFigure as Figure } from "@/lib/data";

/**
 * A captioned project image. Clicking opens the full-size file in a new tab,
 * which doubles as zoom for dense diagrams and schematics.
 */
export default function ProjectFigure({ figure, priority = false }: { figure: Figure; priority?: boolean }) {
  const tone = figure.tone ?? "dark";
  return (
    <figure className={`fig fig-${tone}`}>
      <a
        href={figure.src}
        target="_blank"
        rel="noopener noreferrer"
        className="fig-frame"
        aria-label={`Open full size: ${figure.caption ?? figure.alt}`}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={figure.src}
          alt={figure.alt}
          width={figure.width}
          height={figure.height}
          loading={priority ? "eager" : "lazy"}
          decoding="async"
          style={{ "--w": `${figure.width}px` } as CSSProperties}
        />
      </a>
      {figure.caption && <figcaption>{figure.caption}</figcaption>}
    </figure>
  );
}
