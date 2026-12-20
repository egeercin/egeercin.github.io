"use client";

import { usePathname, useRouter } from "next/navigation";
import { Home, User, Briefcase, Mail } from "lucide-react";
import { IconBar, IconBarItem } from "@/components/ui/icon-bar";
import ThemeToggle from "@/components/ThemeToggle";

const links = [
  { href: "/", label: "Home", icon: Home },
  { href: "/about", label: "About", icon: User },
  { href: "/work", label: "Work", icon: Briefcase },
  { href: "/contact", label: "Contact", icon: Mail },
];

export default function Nav() {
  const pathname = usePathname();
  const router = useRouter();

  // The deepest matching route is the active one (so /work/foo highlights Work,
  // and "/" only matches the homepage). Drives the IconBar's selected state,
  // which keeps the current page's label expanded as a "you are here" cue.
  const activeHref =
    links
      .filter((l) =>
        l.href === "/" ? pathname === "/" : pathname.startsWith(l.href)
      )
      .sort((a, b) => b.href.length - a.href.length)[0]?.href ?? null;

  return (
    <nav
      aria-label="Primary"
      className="fixed bottom-6 left-1/2 z-50 -translate-x-1/2"
    >
      <div
        className="flex items-center gap-1 rounded-2xl p-2 backdrop-blur-md"
        style={{
          background: "var(--nav-bg)",
          border: "1px solid var(--border)",
          boxShadow: "0 14px 44px rgba(0, 0, 0, 0.4)",
        }}
      >
        <IconBar value={activeHref} className="flex-nowrap gap-1">
          {links.map((link) => (
            <IconBarItem
              key={link.href}
              icon={link.icon}
              label={link.label}
              value={link.href}
              onClick={() => router.push(link.href)}
            />
          ))}
        </IconBar>

        <span
          aria-hidden
          className="mx-1 h-5 w-px"
          style={{ background: "var(--border-strong)" }}
        />
        <ThemeToggle />
      </div>
    </nav>
  );
}
