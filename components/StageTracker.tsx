/** Segmented build-progress bar for an ongoing project. */
export default function StageTracker({ stages, current }: { stages: string[]; current: number }) {
  return (
    <div className="stage-wrap">
      <p className="stage-caption">
        stage {current + 1} of {stages.length} · <span>{stages[current]}</span>
      </p>
      <ol className="stage-track" aria-label="Build stages">
        {stages.map((stage, i) => {
          const state = i < current ? "done" : i === current ? "current" : "todo";
          return (
            <li
              key={stage}
              className={`stage stage-${state}`}
              title={stage}
              aria-current={state === "current" ? "step" : undefined}
            >
              <span className="sr-only">
                {stage}: {state === "done" ? "done" : state === "current" ? "in progress" : "not started"}
              </span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
