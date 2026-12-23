import Link from "next/link";
import { projects, recentlyRead } from "@/lib/data";
import HeroCanvas from "@/components/HeroCanvas";
import HeroSecret from "@/components/HeroSecret";
import VisitorGlobe from "@/components/VisitorGlobe";
import { projectHref } from "@/components/ProjectTile";

const STATUS = { ongoing: "building", complete: "completed" } as const;

export default function Home() {
  const building = projects.find((p) => p.status === "ongoing");
  const featured = projects.filter((p) => p.featured);
  const lastRead = recentlyRead[0];
  const stage = building?.stages ? (building.currentStage ?? 0) : null;

  return (
    <div className="landing">
      <section className="hero" aria-labelledby="hero-title">
        <HeroCanvas />
        <HeroSecret />

        <div className="hero-inner">
          <p className="hero-kicker">Electrical &amp; Computer Engineering · University of Toronto</p>
          <h1 id="hero-title" className="hero-title">
            I design tools for <span className="hero-accent">the&nbsp;future.</span>
          </h1>
          <p className="hero-lede">
            I design and build small machines that sense, decide and adapt: from a coffee maker that
            doses caffeine by how you slept to a keychain music player that learns your music taste.
          </p>
          <div className="hero-actions">
            <Link href="/work/" className="btn-signal">
              See my projects <span aria-hidden="true">→</span>
            </Link>
            <Link href="/contact/" className="btn-ghost">
              Get in touch
            </Link>
          </div>
        </div>

        {building && (
          <Link href={projectHref(building)} className="hero-status">
            <span className="live-dot" aria-hidden="true" />
            <span>
              now building <strong>{building.title}</strong>
              {stage !== null && building.stages && (
                <span className="hero-status-note">
                  {" "}
                  · stage {stage + 1} of {building.stages.length}
                </span>
              )}
            </span>
            <span aria-hidden="true">→</span>
          </Link>
        )}
      </section>

      <div className="page landing-below">
        <section>
          <div className="flex items-baseline justify-between mb-2">
            <h2 className="subhead">selected work</h2>
            <Link href="/work/" className="quiet-link">
              all projects →
            </Link>
          </div>
          <ul className="rows">
            {featured.map((p, i) => (
              <li key={p.id}>
                <Link href={projectHref(p)} className="row row-link work-row">
                  <span className="work-row-num">{String(i + 1).padStart(2, "0")}</span>
                  <span className="work-row-main">
                    <span className="row-top">
                      <span className="row-title">{p.title}</span>
                      <span className="row-meta">
                        {p.status === "ongoing" && <span className="live-dot" aria-hidden="true" />}
                        {STATUS[p.status]} · {p.year}
                      </span>
                    </span>
                    <span className="row-sub block">{p.context}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>

        <section className="mt-16">
          <h2 className="subhead">currently</h2>
          <dl className="now-list">
            <div className="now-row">
              <dt>studying</dt>
              <dd>
                <span className="now-main">Electrical &amp; Computer Engineering, University of Toronto</span>
                <span className="now-note">first year</span>
              </dd>
            </div>
            {lastRead && (
              <div className="now-row">
                <dt>last read</dt>
                <dd>
                  <span className="now-main">
                    <em>{lastRead.title}</em>
                  </span>
                  <span className="now-note">{lastRead.author}</span>
                </dd>
              </div>
            )}
          </dl>
        </section>
      </div>

      <VisitorGlobe />
    </div>
  );
}
