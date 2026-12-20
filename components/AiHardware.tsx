/** Two line drawings for the About page: a small neural network and a chip. */
const LAYERS = [
  [40, 80, 120],
  [22, 60, 100, 138],
  [50, 110],
].map((ys, l) => ys.map((y) => ({ x: 28 + l * 62, y })));

// one highlighted path through the network
const PATH = [1, 2, 0];

export default function AiHardware() {
  return (
    <div className="duo">
      <div className="duo-item">
        <svg viewBox="0 0 180 160" role="img" aria-label="Drawing of a small neural network" fill="none" stroke="currentColor">
          {LAYERS.slice(0, -1).flatMap((layer, l) =>
            layer.flatMap((a, i) =>
              LAYERS[l + 1].map((b, j) => {
                const lit = PATH[l] === i && PATH[l + 1] === j;
                return (
                  <line
                    key={`${l}-${i}-${j}`}
                    x1={a.x}
                    y1={a.y}
                    x2={b.x}
                    y2={b.y}
                    stroke={lit ? "var(--signal)" : "currentColor"}
                    strokeWidth={lit ? 2 : 1}
                    strokeOpacity={lit ? 1 : 0.35}
                  />
                );
              }),
            ),
          )}
          {LAYERS.flatMap((layer, l) =>
            layer.map((n, i) => {
              const lit = PATH[l] === i;
              return (
                <circle
                  key={`${l}-${i}`}
                  cx={n.x}
                  cy={n.y}
                  r={8}
                  fill={lit ? "var(--signal)" : "var(--background)"}
                  stroke={lit ? "var(--signal)" : "currentColor"}
                  strokeWidth={1.5}
                />
              );
            }),
          )}
        </svg>
      </div>

      <span className="duo-link" aria-hidden="true" />

      <div className="duo-item">
        <svg viewBox="0 0 180 160" role="img" aria-label="Drawing of a microchip" fill="none" stroke="currentColor" strokeWidth={1.5}>
          {[50, 70, 90, 110, 130].map((x) => (
            <path key={x} d={`M${x} 14V32M${x} 128V146`} strokeLinecap="round" />
          ))}
          {[40, 60, 80, 100, 120].map((y) => (
            <path key={y} d={`M24 ${y}H42M138 ${y}H156`} strokeLinecap="round" />
          ))}
          <rect x={42} y={32} width={96} height={96} rx={8} fill="var(--background)" />
          <circle cx={54} cy={44} r={3} />
          <path d="M70 32V58M110 128V102M42 100H68M138 60H112" strokeOpacity={0.5} />
          <rect x={68} y={58} width={44} height={44} rx={4} stroke="var(--signal)" strokeWidth={2} />
          <rect x={80} y={70} width={20} height={20} rx={2} fill="var(--signal)" stroke="none" />
        </svg>
      </div>
    </div>
  );
}
