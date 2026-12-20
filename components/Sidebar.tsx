"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { sections, siteConfig } from "@/lib/data";
import ThemeToggle from "@/components/ThemeToggle";

function isActive(pathname: string, href: string) {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}

/**
 * The site's left column (zikorachinedu / krishnalam style): who I am, a
 * numbered section index, and quiet links. Sticky on desktop, stacked on top
 * on small screens.
 */
export default function Sidebar() {
  const pathname = usePathname() ?? "/";

  return (
    <aside className="sidebar">
      <div className="sidebar-inner">
        <div className="flex items-baseline justify-between gap-4">
          <Link href="/" className="sidebar-name">
            {siteConfig.name}
          </Link>
          <ThemeToggle />
        </div>

        <div className="sidebar-bio">
          <p>
            I&apos;m an Electrical &amp; Computer Engineering student at the{" "}
            <strong>University of Toronto</strong>, drawn to where AI meets hardware.
          </p>
          <p className="sidebar-bio-more">
            Right now I&apos;m building a keychain-sized music player that learns my music taste.
          </p>
        </div>

        <nav aria-label="Sections">
          <ol className="section-nav">
            {sections.map((s, i) => {
              const active = isActive(pathname, s.href);
              return (
                <li key={s.href}>
                  <Link
                    href={s.href}
                    className={`section-link ${active ? "is-active" : ""}`}
                    aria-current={active ? "page" : undefined}
                  >
                    <span className="section-num">{String(i + 1).padStart(2, "0")}</span>
                    <span className="section-text">
                      <span className="section-label-text">{s.label}</span>
                      <span className="section-hint">{s.hint}</span>
                    </span>
                    <span className="section-arrow" aria-hidden="true">
                      →
                    </span>
                  </Link>
                </li>
              );
            })}
          </ol>
        </nav>

        <a href="/Ege_Ercin_CV.pdf" target="_blank" rel="noopener noreferrer" className="quiet-link">
          resume <span aria-hidden="true">↗</span>
        </a>

        <div className="sidebar-foot">
          <a href={`mailto:${siteConfig.email}`} className="quiet-link">
            email
          </a>
          <a href={siteConfig.github} target="_blank" rel="noopener noreferrer" className="quiet-link">
            github
          </a>
          <a href={siteConfig.linkedin} target="_blank" rel="noopener noreferrer" className="quiet-link">
            linkedin
          </a>
        </div>
      </div>
    </aside>
  );
}
