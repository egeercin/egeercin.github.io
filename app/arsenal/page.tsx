import type { Metadata } from "next";
import Arsenal from "@/components/Arsenal";

// Unlisted on purpose: no link anywhere on the site, and search engines are
// told to skip it. The parts themselves are never in the build (lib/arsenal.ts).
export const metadata: Metadata = {
  title: "Arsenal",
  description: "",
  robots: { index: false, follow: false },
};

export default function ArsenalPage() {
  return <Arsenal />;
}
