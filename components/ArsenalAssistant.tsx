"use client";

import { useState } from "react";
import type { Part } from "@/lib/arsenal";
import { askArsenal, type Message, type Proposal } from "@/lib/assistant";
import s from "./Arsenal.module.css";

const LABELS: Record<string, string> = { partNumber: "part number", qty: "quantity" };
const label = (field: string) => LABELS[field] ?? field;

function Change({ proposal, parts }: { proposal: Proposal; parts: Part[] }) {
  if (proposal.op === "add") {
    const { name, qty = 1, ...rest } = proposal.set;
    const details = Object.values(rest).filter(Boolean).join(" · ");
    return (
      <span>
        <b>add</b> {qty} × {name}
        {details && <small>{details}</small>}
      </span>
    );
  }
  const part = parts.find((p) => p.id === proposal.id);
  if (!part) return <span>already deleted</span>;
  if (proposal.op === "delete") {
    return (
      <span>
        <b className={s.danger}>delete</b> {part.name}
        <small>{[`${part.qty} in stock`, part.location].filter(Boolean).join(" · ")}</small>
      </span>
    );
  }
  return (
    <span>
      {part.name}
      {Object.entries(proposal.set).map(([field, to]) => {
        const from = part[field as keyof Part];
        return (
          <small key={field}>
            {label(field)}: {from !== "" && <><del>{from}</del> → </>}
            <ins>{to}</ins>
          </small>
        );
      })}
    </span>
  );
}

/**
 * Ask about the parts in plain words. Changes it suggests are saved only once
 * approved; viewers never get any.
 */
export default function ArsenalAssistant({
  password,
  canEdit,
  parts,
  onApply,
}: {
  password: string;
  canEdit: boolean;
  parts: Part[];
  onApply: (proposals: Proposal[]) => void;
}) {
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [history, setHistory] = useState<Message[]>([]);
  const [answer, setAnswer] = useState<{ question: string; reply: string } | null>(null);
  const [proposals, setProposals] = useState<Proposal[]>([]);
  const [skipped, setSkipped] = useState<Set<number>>(new Set());
  const [note, setNote] = useState("");

  const ask = async () => {
    const question = draft.trim();
    if (!question || busy) return;
    setBusy(true);
    setError("");
    setNote("");
    try {
      const messages: Message[] = [...history, { role: "user", content: question }];
      const out = await askArsenal(password, messages, parts);
      setHistory([...messages, { role: "assistant" as const, content: out.reply }].slice(-6));
      setAnswer({ question, reply: out.reply });
      setProposals(out.proposals);
      setSkipped(new Set());
      setDraft("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong.");
    } finally {
      setBusy(false);
    }
  };

  const chosen = proposals.filter((_, i) => !skipped.has(i));
  const finish = (message: string) => {
    setProposals([]);
    setNote(message);
  };

  return (
    <section aria-label="Assistant" className={s.assistant}>
      <form
        className={s.ask}
        onSubmit={(e) => {
          e.preventDefault();
          ask();
        }}
      >
        <textarea
          rows={1}
          maxLength={canEdit ? 4000 : 500}
          className="field"
          aria-label="Ask about your parts"
          placeholder={canEdit ? "Ask, say “sort these”, or paste a list to add…" : "Ask about the parts…"}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key !== "Enter" || e.shiftKey || e.nativeEvent.isComposing) return;
            e.preventDefault();
            ask();
          }}
        />
        <button type="submit" className="btn-plain" disabled={busy || !draft.trim()}>
          {busy ? "thinking…" : "ask"}
        </button>
      </form>

      {error && <p role="alert" className={s.error}>{error}</p>}

      <div aria-live="polite">
        {answer && (
          <div className={s.answer}>
            <p className={s.asked}>{answer.question}</p>
            <p>{answer.reply}</p>
          </div>
        )}
        {note && <p className={s.asked}>{note}</p>}
      </div>

      {proposals.length > 0 && (
        <>
          <ul className={s.changes}>
            {proposals.map((p, i) => (
              <li key={i}>
                <label>
                  <input
                    type="checkbox"
                    checked={!skipped.has(i)}
                    onChange={(e) => {
                      const next = new Set(skipped);
                      if (e.target.checked) next.delete(i);
                      else next.add(i);
                      setSkipped(next);
                    }}
                  />
                  <Change proposal={p} parts={parts} />
                </label>
              </li>
            ))}
          </ul>
          <div className={s.actions}>
            <button
              type="button"
              className="btn-plain"
              disabled={chosen.length === 0}
              onClick={() => {
                onApply(chosen);
                finish(`${chosen.length} ${chosen.length === 1 ? "change" : "changes"} made.`);
              }}
            >
              save {chosen.length} {chosen.length === 1 ? "change" : "changes"}
            </button>
            <button type="button" className={s.quiet} onClick={() => finish("Nothing was changed.")}>
              discard
            </button>
          </div>
        </>
      )}
    </section>
  );
}
