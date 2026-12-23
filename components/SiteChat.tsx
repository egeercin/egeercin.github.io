"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { askSite, type Message } from "@/lib/assistant";
import { WorkerError } from "@/lib/worker";
import s from "./SiteChat.module.css";

const PER_SESSION = 5;
const STARTERS = ["What is Hey Vital?", "What is Ege building now?", "What can Ege do with hardware?"];
const STORE = "chat";

interface Chat {
  session: string;
  messages: Message[];
  left: number;
}

const fresh = (): Chat => ({ session: crypto.randomUUID(), messages: [], left: PER_SESSION });

/** The conversation lasts as long as the tab. */
function load(): Chat {
  try {
    const saved = JSON.parse(sessionStorage.getItem(STORE) ?? "");
    if (saved.session && Array.isArray(saved.messages)) return saved;
  } catch {
    // nothing saved, or storage is off
  }
  return fresh();
}

/** "Ask about my work", in the corner of every page. The limits are enforced by the Worker. */
export default function SiteChat() {
  const pathname = usePathname() ?? "/";
  const [open, setOpen] = useState(false);
  const [chat, setChat] = useState<Chat | null>(null);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const launcher = useRef<HTMLButtonElement>(null);
  const log = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (open) input.current?.focus();
  }, [open]);

  useEffect(() => {
    log.current?.scrollTo({ top: log.current.scrollHeight });
  }, [chat, busy, error, open]);

  if (pathname.startsWith("/arsenal")) return null;

  const save = (next: Chat) => {
    setChat(next);
    try {
      sessionStorage.setItem(STORE, JSON.stringify(next));
    } catch {
      // storage is off: the chat still works until the page is left
    }
  };

  const show = () => {
    setChat((c) => c ?? load());
    setOpen(true);
  };

  const close = () => {
    setOpen(false);
    // the launcher is back on the page after this render
    requestAnimationFrame(() => launcher.current?.focus());
  };

  const send = async (question: string) => {
    const content = question.trim();
    if (!chat || !content || busy || chat.left <= 0) return;
    const messages: Message[] = [...chat.messages, { role: "user", content }];
    setChat({ ...chat, messages });
    setDraft("");
    setError("");
    setBusy(true);
    try {
      const { reply, left } = await askSite(chat.session, messages);
      save({ ...chat, messages: [...messages, { role: "assistant", content: reply.replaceAll("**", "") }], left });
    } catch (e) {
      // unanswered: put the question back, ready to send again
      setChat({ ...chat, left: e instanceof WorkerError && e.limit ? 0 : chat.left });
      setDraft(content);
      setError(e instanceof Error ? e.message : "Something went wrong.");
    } finally {
      setBusy(false);
      input.current?.focus();
    }
  };

  if (!open || !chat) {
    return (
      <button ref={launcher} type="button" className={s.launcher} onClick={show}>
        ask about my work
      </button>
    );
  }

  const done = chat.left <= 0;
  return (
    <section
      aria-label="Ask about Ege's work"
      className={s.panel}
      onKeyDown={(e) => {
        if (e.key === "Escape") close();
      }}
    >
      <header className={s.head}>
        <h2>Ask about my work</h2>
        <button type="button" className={s.quiet} onClick={close}>
          close
        </button>
      </header>

      <div ref={log} role="log" aria-busy={busy} tabIndex={0} aria-label="Conversation" className={s.log}>
        {chat.messages.length === 0 && (
          <>
            <p className={s.intro}>An AI that has read this site. It can be wrong, so check the project pages.</p>
            <ul className={s.starters}>
              {STARTERS.map((q) => (
                <li key={q}>
                  <button type="button" onClick={() => send(q)}>
                    {q}
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}
        {chat.messages.map((m, i) => (
          <p key={i} className={m.role === "user" ? s.question : s.reply}>
            <span className="sr-only">{m.role === "user" ? "You: " : "Assistant: "}</span>
            {m.content}
          </p>
        ))}
        {busy && <p className={s.thinking}>thinking…</p>}
        {error && <p role="alert" className={s.error}>{error}</p>}
      </div>

      <form
        className={s.form}
        onSubmit={(e) => {
          e.preventDefault();
          send(draft);
        }}
      >
        <input
          ref={input}
          className="field"
          aria-label="Your question"
          placeholder={done ? "No messages left" : "Your question"}
          maxLength={500}
          autoComplete="off"
          disabled={done}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
        />
        <button type="submit" className="btn-signal" disabled={done || busy || !draft.trim()}>
          Ask
        </button>
      </form>
      <p className={s.left}>
        {done ? (
          <>
            That&apos;s all for now. <a href="/contact/" className="inline-link">Contact Ege</a>
          </>
        ) : (
          `${chat.left} of ${PER_SESSION} messages left`
        )}
      </p>
    </section>
  );
}
