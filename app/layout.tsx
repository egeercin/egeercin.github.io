import type { Metadata } from "next";
import { Manrope, Bricolage_Grotesque, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import Sidebar from "@/components/Sidebar";
import SiteChat from "@/components/SiteChat";
import ThemeScript from "@/components/ThemeScript";

const body = Manrope({ subsets: ["latin"], variable: "--font-sans", display: "swap" });
const display = Bricolage_Grotesque({ subsets: ["latin"], variable: "--font-bricolage", display: "swap" });
const mono = JetBrains_Mono({ subsets: ["latin"], variable: "--font-jetbrains", display: "swap" });

export const metadata: Metadata = {
  title: "Ege Ercin",
  description: "ECE student at the University of Toronto, designing tools for the future.",
  openGraph: {
    title: "Ege Ercin",
    description: "ECE student at the University of Toronto.",
    type: "website",
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      data-scroll-behavior="smooth"
      suppressHydrationWarning
      className={`${body.variable} ${display.variable} ${mono.variable}`}
    >
      <body>
        <ThemeScript />
        <div className="shell">
          <Sidebar />
          <main className="content">{children}</main>
        </div>
        <SiteChat />
      </body>
    </html>
  );
}
