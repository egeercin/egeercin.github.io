"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  applyChange,
  fromBackup,
  isLow,
  login,
  safeLink,
  saveChange,
  session,
  toBackup,
  type Change,
  type Part,
  type Session,
} from "@/lib/arsenal";
import { toChange } from "@/lib/assistant";
import ArsenalAssistant from "./ArsenalAssistant";
import s from "./Arsenal.module.css";

const message = (e: unknown) => (e instanceof Error ? e.message : "Something went wrong.");

/**
 * Private parts list. See lib/arsenal.ts for who can do what. The login is on
 * the home page (HeroSecret); leaving or reloading this page locks it.
 */
export default function Arsenal() {
  const router = useRouter();
  const [unlocked] = useState(() => session.current);

  useEffect(() => {
    if (!unlocked) router.replace("/#arsenal");
    return () => {
      session.current = null;
    };
  }, [unlocked, router]);

  const lock = useCallback(() => router.push("/"), [router]);

  if (!unlocked) return <div className="page" />;
  return <Bench initial={unlocked} onLock={lock} />;
}

// ─── Parts list ──────────────────────────────────────────────────────────────

function Bench({ initial, onLock }: { initial: Session; onLock: () => void }) {
  const { password } = initial;
  const canEdit = initial.role === "admin";

  const [parts, setParts] = useState(initial.parts);
  const latest = useRef(initial.parts); // what is on screen
  const saved = useRef(initial.parts); // what the server has
  const pending = useRef(0);
  const queue = useRef<Promise<void>>(Promise.resolve());

  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("");
  const [lowOnly, setLowOnly] = useState(false);
  const [editing, setEditing] = useState<Part | "new" | null>(null);

  const show = useCallback((next: Part[]) => {
    latest.current = next;
    setParts(next);
  }, []);

  /** Show an edit at once and save it in order. An edit that can't be saved is undone on screen. */
  const change = (edit: Change) => {
    show(applyChange(latest.current, edit));
    pending.current++;
    setStatus("saving…");
    setError("");
    queue.current = queue.current.then(async () => {
      try {
        await saveChange(password, edit);
        saved.current = applyChange(saved.current, edit);
        setStatus("saved");
      } catch (e) {
        setStatus("");
        setError(`That change wasn't saved. ${message(e)}`);
      }
      if (--pending.current === 0) show(saved.current);
    });
  };

  // Coming back to the page: pick up edits made on another device.
  useEffect(() => {
    const onVisible = async () => {
      if (document.visibilityState !== "visible" || pending.current) return;
      try {
        const fresh = await login(password);
        if (pending.current) return; // edited while waiting
        saved.current = fresh.parts;
        show(fresh.parts);
      } catch {
        // keep what is on screen; the next edit reports any real problem
      }
    };
    const onLeave = (e: BeforeUnloadEvent) => {
      if (pending.current) e.preventDefault();
    };
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("beforeunload", onLeave);
    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("beforeunload", onLeave);
    };
  }, [password, show]);

  const adjust = (id: string, by: number) => {
    const part = latest.current.find((p) => p.id === id);
    if (part) change({ put: [{ ...part, qty: Math.max(0, part.qty + by), updatedAt: Date.now() }] });
  };

  const exportBackup = () => {
    const url = URL.createObjectURL(new Blob([toBackup(latest.current)], { type: "application/json" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `arsenal-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const importBackup = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      const put = fromBackup(await file.text(), latest.current);
      if (put.length) change({ put });
      else setStatus("nothing new in that backup");
    } catch {
      setError("That file isn't an arsenal backup.");
    }
  };

  const categories = useMemo(
    () => [...new Set(parts.map((p) => p.category).filter(Boolean))].sort(),
    [parts],
  );
  const locations = useMemo(
    () => [...new Set(parts.map((p) => p.location).filter(Boolean))].sort(),
    [parts],
  );
  const lowCount = parts.filter(isLow).length;
  // a filter whose last part has gone would otherwise hide everything
  const activeCategory = categories.includes(category) ? category : "";
  const activeLow = lowOnly && lowCount > 0;

  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const shown = parts
    .filter((p) => !activeCategory || p.category === activeCategory)
    .filter((p) => !activeLow || isLow(p))
    .filter((p) => {
      const hay = [p.name, p.category, p.spec, p.partNumber, p.location, p.notes]
        .join(" ")
        .toLowerCase();
      return words.every((w) => hay.includes(w));
    })
    .sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));

  return (
    <div className="page">
      <div className="page-header">
        <span className="page-crumb">
          {parts.length} {parts.length === 1 ? "part" : "parts"} ·{" "}
          {parts.reduce((n, p) => n + p.qty, 0)} in stock
        </span>
        <button
          type="button"
          className={s.quiet}
          onClick={async () => {
            await queue.current;
            onLock();
          }}
        >
          lock
        </button>
      </div>

      <div className={s.head}>
        <h1 className="page-title">Arsenal</h1>
        {canEdit ? (
          <button type="button" className="btn-signal" onClick={() => setEditing("new")}>
            Add part
          </button>
        ) : (
          <span className={s.status}>view only</span>
        )}
      </div>

      {error && <p role="alert" className={s.error}>{error}</p>}

      <ArsenalAssistant
        password={password}
        canEdit={canEdit}
        parts={parts}
        onApply={(proposals) => change(toChange(proposals, latest.current))}
      />

      {parts.length > 0 && (
        <div className={s.filters}>
          <input
            type="search"
            aria-label="Search parts"
            placeholder="Search name, spec, location…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="field"
          />
          <select
            aria-label="Category"
            value={activeCategory}
            onChange={(e) => setCategory(e.target.value)}
            className="field"
          >
            <option value="">All categories</option>
            {categories.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
          {lowCount > 0 && (
            <label className={s.check}>
              <input
                type="checkbox"
                checked={activeLow}
                onChange={(e) => setLowOnly(e.target.checked)}
              />
              low stock ({lowCount})
            </label>
          )}
        </div>
      )}

      {parts.length === 0 ? (
        <p className="page-sub">
          {canEdit
            ? "Nothing here yet. Add your first part, or import a backup below."
            : "Nothing here yet."}
        </p>
      ) : shown.length === 0 ? (
        <p className="page-sub">No parts match.</p>
      ) : (
        <ul className="rows">
          {shown.map((p) => {
            const link = safeLink(p.link);
            return (
              <li key={p.id} className={s.part}>
                <div className={s.info}>
                  {canEdit ? (
                    <button type="button" className={s.name} onClick={() => setEditing(p)}>
                      {p.name}
                    </button>
                  ) : (
                    <p className="row-title">{p.name}</p>
                  )}
                  <p className="row-sub">
                    {[p.spec, p.partNumber, p.category].filter(Boolean).join(" · ")}
                    {link && (
                      <>
                        {" "}
                        <a href={link} target="_blank" rel="noopener noreferrer" className="inline-link">
                          link<span className="sr-only"> for {p.name}</span> ↗
                        </a>
                      </>
                    )}
                  </p>
                  {p.notes && <p className={s.notes}>{p.notes}</p>}
                </div>
                <span className={s.location}>{p.location}</span>
                <div className={canEdit ? s.qty : s.stock}>
                  {canEdit && (
                    <button
                      type="button"
                      aria-label={`Use one ${p.name}`}
                      disabled={p.qty === 0}
                      onClick={() => adjust(p.id, -1)}
                    >
                      −
                    </button>
                  )}
                  <span className={isLow(p) ? s.low : undefined}>
                    {p.qty}
                    {isLow(p) && <small>low</small>}
                  </span>
                  {canEdit && (
                    <button type="button" aria-label={`Add one ${p.name}`} onClick={() => adjust(p.id, 1)}>
                      +
                    </button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {canEdit && (
        <div className={s.foot}>
          <button type="button" className={s.quiet} onClick={exportBackup}>
            export
          </button>
          <label className={s.quiet}>
            import
            <input type="file" accept="application/json,.json" onChange={importBackup} className="sr-only" />
          </label>
          <span role="status" className={s.status}>{status}</span>
        </div>
      )}

      {editing && (
        <PartDialog
          part={editing === "new" ? null : editing}
          defaultCategory={activeCategory}
          categories={categories}
          locations={locations}
          onSave={(part) => change({ put: [part] })}
          onDelete={(id) => change({ remove: [id] })}
          onClose={() => setEditing(null)}
        />
      )}
    </div>
  );
}

// ─── Editing ─────────────────────────────────────────────────────────────────

function Dialog({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current;
    el?.showModal();
    return () => el?.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={title}
      className={s.dialog}
      onCancel={(e) => {
        // a file or select picker inside can also send "cancel"
        if (e.target !== e.currentTarget) return;
        e.preventDefault();
        onClose();
      }}
    >
      <h2 className={s.dialogTitle}>{title}</h2>
      {children}
    </dialog>
  );
}

function Field({
  label,
  wide,
  ...input
}: { label: string; wide?: boolean } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className={wide ? s.wide : undefined}>
      <span className="field-label">{label}</span>
      <input className="field" {...input} />
    </label>
  );
}

function PartDialog({
  part,
  defaultCategory,
  categories,
  locations,
  onSave,
  onDelete,
  onClose,
}: {
  part: Part | null;
  defaultCategory: string;
  categories: string[];
  locations: string[];
  onSave: (part: Part) => void;
  onDelete: (id: string) => void;
  onClose: () => void;
}) {
  const submit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const get = (k: string) => String(data.get(k) ?? "").trim();
    if (!get("name")) return;
    onSave({
      id: part?.id ?? crypto.randomUUID(),
      name: get("name"),
      category: get("category"),
      spec: get("spec"),
      partNumber: get("partNumber"),
      location: get("location"),
      qty: Number(get("qty")) || 0,
      lowAt: Number(get("lowAt")) || 0,
      link: get("link"),
      notes: get("notes"),
      updatedAt: Date.now(),
    });
    onClose();
  };

  return (
    <Dialog title={part ? "Edit part" : "Add part"} onClose={onClose}>
      <form onSubmit={submit} className={s.form}>
        <Field wide label="name" name="name" required autoFocus defaultValue={part?.name} placeholder="ESP32-S3 DevKit" />
        <Field label="category" name="category" list="ar-categories" defaultValue={part?.category ?? defaultCategory} placeholder="Microcontrollers" />
        <Field label="location" name="location" list="ar-locations" defaultValue={part?.location} placeholder="Drawer 2" />
        <Field label="spec / value" name="spec" defaultValue={part?.spec} placeholder="8 MB flash, 3.3 V" />
        <Field label="part number" name="partNumber" defaultValue={part?.partNumber} />
        <Field label="quantity" name="qty" type="number" min={0} step={1} required defaultValue={part?.qty ?? 1} />
        <Field label="low stock at (0 = off)" name="lowAt" type="number" min={0} step={1} defaultValue={part?.lowAt ?? 0} />
        <Field wide label="link (datasheet or shop)" name="link" type="url" pattern="https?://.+" title="A link starting with http:// or https://" defaultValue={part?.link} placeholder="https://" />
        <label className={s.wide}>
          <span className="field-label">notes</span>
          <textarea name="notes" rows={3} defaultValue={part?.notes} className="field" />
        </label>
        <datalist id="ar-categories">{categories.map((c) => <option key={c} value={c} />)}</datalist>
        <datalist id="ar-locations">{locations.map((l) => <option key={l} value={l} />)}</datalist>
        <div className={`${s.actions} ${s.wide}`}>
          <button type="submit" className="btn-plain">save</button>
          <button type="button" className={s.quiet} onClick={onClose}>cancel</button>
          {part && (
            <button
              type="button"
              className={`${s.quiet} ${s.delete}`}
              onClick={() => {
                if (!window.confirm(`Delete ${part.name}?`)) return;
                onDelete(part.id);
                onClose();
              }}
            >
              delete
            </button>
          )}
        </div>
      </form>
    </Dialog>
  );
}
