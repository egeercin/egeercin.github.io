import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { projects, siteConfig } from "@/lib/data";
import AsciiArt from "@/components/AsciiArt";
import ProjectFigure from "@/components/ProjectFigure";
import StageTracker from "@/components/StageTracker";
import GithubLink from "@/components/GithubLink";
import { projectHref } from "@/components/ProjectTile";

type Props = { params: Promise<{ slug: string }> };

// Only the projects in lib/data.ts exist; anything else is a 404.
export const dynamicParams = false;

export function generateStaticParams() {
  return projects.map((p) => ({ slug: p.id }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const project = projects.find((p) => p.id === slug);
  if (!project) return {};
  return {
    title: `${project.title} — ${siteConfig.name}`,
    description: project.description,
  };
}

const pad = (n: number) => String(n).padStart(2, "0");

export default async function ProjectPage({ params }: Props) {
  const { slug } = await params;
  const index = projects.findIndex((p) => p.id === slug);
  if (index === -1) notFound();

  const project = projects[index];
  const next = projects[(index + 1) % projects.length];
  const extraLinks = project.links.filter((l) => l.href);

  return (
    <article className="page page-case">
      <div className="page-header">
        <Link href="/work/" className="crumb-back">
          <span aria-hidden="true">←</span> all projects
        </Link>
        <span className="page-crumb">
          project {pad(index + 1)} / {pad(projects.length)}
        </span>
      </div>

      <header className="case-head">
        <p className="case-kicker">
          <span className={`case-status status-${project.status}`}>
            {project.status === "ongoing" && <span className="live-dot" aria-hidden="true" />}
            {project.status === "ongoing" ? "Building" : "Completed"}
          </span>
          <span className="case-kicker-sep" aria-hidden="true">·</span>
          {project.context}
        </p>
        <h1 className="case-title">{project.title}</h1>
      </header>

      {project.cover ? (
        <div className="case-cover">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={project.cover.src}
            alt={project.cover.alt}
            width={project.cover.width}
            height={project.cover.height}
            decoding="async"
          />
        </div>
      ) : (
        <div className="case-cover case-cover-art" role="img" aria-label={`Generated artwork for ${project.title}`}>
          <div className="tile-art">
            <AsciiArt art={project.art ?? "grid"} cols={120} rows={34} />
          </div>
        </div>
      )}

      <div className="case-intro">
        <div>
          <p className="case-lede">{project.description}</p>
          {project.status === "ongoing" && project.stages && (
            <StageTracker stages={project.stages} current={project.currentStage ?? 0} />
          )}
          <div className="case-actions">
            <GithubLink href={project.github} />
            {extraLinks.map((l) => (
              <a key={l.label} href={l.href} target="_blank" rel="noopener noreferrer" className="quiet-link">
                {l.label.toLowerCase()} <span aria-hidden="true">↗</span>
              </a>
            ))}
          </div>
        </div>

        <dl className="case-facts">
          {project.facts.map((f) => (
            <div key={f.label} className="case-fact">
              <dt>{f.label}</dt>
              <dd>{f.value}</dd>
            </div>
          ))}
          <div className="case-fact">
            <dt>stack</dt>
            <dd>{project.tags.join(", ")}</dd>
          </div>
        </dl>
      </div>

      {project.sections.map((section, i) => (
        <section key={section.heading} className="case-section" aria-labelledby={`s-${i}`}>
          <h2 id={`s-${i}`} className="case-h2">
            <span className="case-num">{pad(i + 1)}</span>
            {section.heading}
          </h2>
          <div className="case-body">
            {section.body.map((para) => (
              <p key={para.slice(0, 32)}>{para}</p>
            ))}
          </div>
          {section.figures?.map((f) => <ProjectFigure key={f.src} figure={f} />)}
        </section>
      ))}

      {project.schematics.length > 0 && (
        <section className="case-section" aria-labelledby="schematics">
          <h2 id="schematics" className="case-h2">
            <span className="case-num">{pad(project.sections.length + 1)}</span>
            Schematics &amp; diagrams
          </h2>
          {project.schematics.map((f) => (
            <ProjectFigure key={f.src} figure={f} />
          ))}
        </section>
      )}

      {next.id !== project.id && (
        <Link href={projectHref(next)} className="case-next">
          <span className="case-next-label">next project</span>
          <span className="case-next-title">
            {next.title} <span aria-hidden="true">→</span>
          </span>
        </Link>
      )}
    </article>
  );
}
