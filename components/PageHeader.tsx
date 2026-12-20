import Link from "next/link";
import { sections } from "@/lib/data";

/**
 * "02 / 04 · WORK" breadcrumb with previous / next section arrows.
 */
export default function PageHeader({ href }: { href: string }) {
  const i = Math.max(0, sections.findIndex((s) => s.href === href));
  const prev = sections[(i - 1 + sections.length) % sections.length];
  const next = sections[(i + 1) % sections.length];
  const pad = (n: number) => String(n).padStart(2, "0");

  return (
    <div className="page-header">
      <span className="page-crumb">
        {pad(i + 1)} / {pad(sections.length)} · {sections[i].label}
      </span>
      <span className="flex items-center gap-1">
        <Link href={prev.href} className="crumb-arrow" aria-label={`Previous: ${prev.label}`}>
          ←
        </Link>
        <Link href={next.href} className="crumb-arrow" aria-label={`Next: ${next.label}`}>
          →
        </Link>
      </span>
    </div>
  );
}
