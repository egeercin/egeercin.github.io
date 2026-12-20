import { Fragment, type CSSProperties } from "react";
import { recentlyRead, skills } from "@/lib/data";
import PageHeader from "@/components/PageHeader";
import AiHardware from "@/components/AiHardware";

// The bio appears one word at a time. "word-key" words are highlighted;
// "word-signal" words are orange.
const BIO: [word: string, tone?: "word-key" | "word-signal"][] = [
  ..."I'm Ege, a first-year ECE student at U of T. I build".split(" ").map((w): [string] => [w]),
  ["circuits,", "word-key"],
  ["software", "word-key"],
  ["and"],
  ["systems", "word-key"],
  ["where"],
  ["AI", "word-signal"],
  ["meets", "word-signal"],
  ["hardware.", "word-signal"],
];

export const metadata = {
  title: "About — Ege Ercin",
  description: "About Ege Ercin — ECE student at the University of Toronto.",
};

export default function About() {
  return (
    <div className="page">
      <PageHeader href="/about" />

      <div className="flex items-center gap-5 mb-10">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/images/profile.png" alt="Ege Ercin" className="about-avatar float" />
        <div>
          <h1 className="page-title">About</h1>
          <p className="page-sub page-sub-tight">Studying in Toronto.</p>
        </div>
      </div>

      <div className="prose-plain">
        <p>
          {BIO.map(([word, tone], i) => (
            <Fragment key={i}>
              <span className={`word ${tone ?? ""}`} style={{ "--i": i } as CSSProperties}>
                {word}
              </span>{" "}
            </Fragment>
          ))}
        </p>
      </div>

      <AiHardware />

      <section className="mt-14">
        <h2 className="subhead">recently read</h2>
        <ul className="rows">
          {recentlyRead.map((book) => (
            <li key={book.title} className="row">
              <div className="row-top">
                <p className="row-title">
                  <em>{book.title}</em>
                </p>
                <span className="row-meta">{book.author}</span>
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-14">
        <h2 className="subhead">tools</h2>
        <p className="inline-list">
          {skills.map((s, i) => (
            <span key={s}>
              {i > 0 && <span className="inline-sep"> · </span>}
              {s}
            </span>
          ))}
        </p>
      </section>
    </div>
  );
}
