import type { Metadata } from "next";
import { Manrope, Bricolage_Grotesque, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import Sidebar from "@/components/Sidebar";
import ThemeScript from "@/components/ThemeScript";
import VisitorGlobe from "@/components/VisitorGlobe";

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
          <div className="content">
            <main>{children}</main>
            <VisitorGlobe />
          </div>
        </div>
      </body>
    </html>
  );
}
