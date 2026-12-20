import { projects, experience } from "@/lib/data";
import PageHeader from "@/components/PageHeader";
import ProjectTile from "@/components/ProjectTile";

export const metadata = {
  title: "Work — Ege Ercin",
  description: "Projects, research, and things built by Ege Ercin.",
};

function GroupHeading({ label, count }: { label: string; count: number }) {
  return (
    <h2 className="group-heading">
      {label} <span className="group-count">{count}</span>
    </h2>
  );
}

export default function Work() {
  const ongoing = projects.filter((p) => p.status === "ongoing");
  const complete = projects.filter((p) => p.status === "complete");

  return (
    <div className="page">
      <PageHeader href="/work" />

      <h1 className="display-title">Projects</h1>

      {complete.length > 0 && (
        <section className="mb-20">
          <GroupHeading label="Completed" count={complete.length} />
          <div className="tile-grid">
            {complete.map((p) => (
              <ProjectTile key={p.id} project={p} />
            ))}
          </div>
        </section>
      )}

      {ongoing.length > 0 && (
        <section className="mb-20">
          <GroupHeading label="Now building" count={ongoing.length} />
          <div className="flex flex-col gap-12">
            {ongoing.map((p) => (
              <ProjectTile key={p.id} project={p} size="wide" />
            ))}
          </div>
        </section>
      )}

      <section>
        <h2 className="subhead">experience &amp; education</h2>
        <ul className="rows">
          {experience.map((exp) => (
            <li key={exp.role} className="row">
              <div className="row-top">
                <h3 className="row-title">{exp.role}</h3>
                <span className="row-meta">{exp.period.toLowerCase()}</span>
              </div>
              <p className="row-sub">{exp.company}</p>
              <p className="row-body">{exp.description}</p>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
