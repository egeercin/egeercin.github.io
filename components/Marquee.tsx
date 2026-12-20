/**
 * Infinite horizontal marquee. Renders the items twice so the -50% scroll
 * loops seamlessly. Pauses on hover; frozen under reduced-motion (see CSS).
 */
export default function Marquee({ items }: { items: string[] }) {
  const row = (
    <span className="marquee-item">
      {items.map((item) => (
        <span key={item} className="marquee-item">
          {item}
          <span className="marquee-dot" aria-hidden="true" />
        </span>
      ))}
    </span>
  );

  return (
    <div className="marquee py-3" aria-hidden="true">
      <div className="marquee-track">
        {row}
        {row}
      </div>
    </div>
  );
}
