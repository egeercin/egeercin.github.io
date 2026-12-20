import Link from "next/link";
import type { Project } from "@/lib/data";
import AsciiArt from "@/components/AsciiArt";
import StageTracker from "@/components/StageTracker";

const STATUS_LABEL: Record<Project["status"], string> = {
  ongoing: "Building",
  complete: "Completed",
};

export const projectHref = (p: Pick<Project, "id">) => `/work/${p.id}/`;

/**
 * Project tile (jarabana-style): a full-bleed visual with the title set large
 * in the corner and a status flag.
 * The whole tile links to the project's own page.
 */
export default function ProjectTile({
  project,
  size = "half",
}: {
  project: Project;
  size?: "wide" | "half";
}) {
  const hasImage = project.image.trim() !== "";
  const [cols, rows] = size === "wide" ? [120, 34] : [66, 30];
  const href = projectHref(project);

  return (
    <article id={project.id} className="project">
      <Link href={href} className="tile-link" aria-label={`${project.title}: read the project write-up`}>
        <div className={`tile tile-${size} tile-${project.status}`}>
          <div className="tile-art">
            {hasImage ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={project.image} alt="" loading="lazy" />
            ) : (
              <AsciiArt art={project.art ?? "grid"} cols={cols} rows={rows} />
            )}
          </div>

          <div className="tile-foot">
            <div>
              <h3 className="tile-title">{project.title}</h3>
              {project.context && <p className="tile-context">{project.context}</p>}
            </div>
            <span className={`tile-status status-${project.status}`}>
              {project.status === "ongoing" && <span className="live-dot" aria-hidden="true" />}
              {STATUS_LABEL[project.status]}
            </span>
          </div>
        </div>
      </Link>

      <div className="project-text">
        <p className="project-desc">{project.description}</p>
        <p className="project-stack">
          {project.year} — {project.tags.join(", ").toLowerCase()}
        </p>
        {project.status === "ongoing" && project.stages && (
          <StageTracker stages={project.stages} current={project.currentStage ?? 0} />
        )}
        <p className="project-links">
          <Link href={href} className="quiet-link link-signal">
            read the write-up <span aria-hidden="true">→</span>
          </Link>
        </p>
      </div>
    </article>
  );
}
