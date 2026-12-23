"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  STORAGE_KEY,
  checkRepo,
  isLow,
  merge,
  open,
  parseInventory,
  restore,
  safeLink,
  seal,
  serialize,
  session,
  syncInventory,
  type Inventory,
  type Part,
  type Vault,
  type VaultKey,
} from "@/lib/arsenal";
import { applyProposals, checkCode } from "@/lib/assistant";
import ArsenalAssistant from "./ArsenalAssistant";
import s from "./Arsenal.module.css";

const message = (e: unknown) => (e instanceof Error ? e.message : "Something went wrong.");

/**
 * Private parts inventory. See lib/arsenal.ts for how it is stored. The login
 * is on the home page (HeroSecret); leaving or reloading this page locks it.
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
  return <Bench initial={unlocked.vault} vaultKey={unlocked.key} onLock={lock} />;
}

// ─── Inventory ───────────────────────────────────────────────────────────────

function Bench({
  initial,
  vaultKey,
  onLock,
}: {
  initial: Vault;
  vaultKey: VaultKey;
  onLock: () => void;
}) {
  const [vault, setVault] = useState(initial);
  const latest = useRef(initial);
  const alive = useRef(true);
  const writes = useRef<Promise<void>>(Promise.resolve());
  const timer = useRef<number | undefined>(undefined);
  const syncing = useRef(false);
  const syncAgain = useRef(false);

  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("");
  const [lowOnly, setLowOnly] = useState(false);
  const [editing, setEditing] = useState<Part | "new" | null>(null);
  const [showSync, setShowSync] = useState(false);
  const [showAi, setShowAi] = useState(false);

  /** Update memory now, then write to disk in order. */
  const store = useCallback(
    (next: Vault) => {
      latest.current = next;
      setVault(next);
      writes.current = writes.current.then(async () => {
        try {
          localStorage.setItem(STORAGE_KEY, await seal(next, vaultKey));
        } catch {
          setError("Couldn't save on this device. Export a backup before closing the page.");
        }
      });
    },
    [vaultKey],
  );

  const runSync = useCallback(async () => {
    if (syncing.current) {
      syncAgain.current = true;
      return;
    }
    syncing.current = true;
    try {
      do {
        syncAgain.current = false;
        const { sync, inventory } = latest.current;
        if (!sync) break;
        setStatus("syncing…");
        const merged = await syncInventory(sync, inventory);
        // disconnected or locked while waiting
        if (!alive.current || !latest.current.sync) break;
        // edits made while waiting are kept, and pushed by the next round
        const now = merge(latest.current.inventory, merged);
        if (serialize(now) !== serialize(latest.current.inventory)) {
          store({ ...latest.current, inventory: now });
        }
        setError("");
        setStatus("synced");
      } while (syncAgain.current);
    } catch (e) {
      setStatus("not synced");
      setError(message(e));
    } finally {
      syncing.current = false;
    }
  }, [store]);

  const change = (inventory: Inventory) => {
    store({ ...latest.current, inventory });
    if (!latest.current.sync) return;
    setStatus("syncing…");
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(runSync, 1200);
  };

  useEffect(() => {
    alive.current = true;
    runSync();
    return () => {
      alive.current = false;
      window.clearTimeout(timer.current);
    };
  }, [runSync]);

  // Another tab saved: fold its version in, so neither tab overwrites the other.
  useEffect(() => {
    const onStorage = async (e: StorageEvent) => {
      if (e.key !== STORAGE_KEY && e.key !== null) return;
      if (!e.newValue) return onLock();
      try {
        const theirs = await open(e.newValue, vaultKey);
        const inventory = merge(latest.current.inventory, theirs.inventory);
        const next = { ...theirs, inventory };
        if (serialize(inventory) !== serialize(theirs.inventory)) store(next);
        else {
          latest.current = next;
          setVault(next);
        }
      } catch {
        onLock(); // re-created with a different passphrase
      }
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [vaultKey, store, onLock]);

  const { parts } = vault.inventory;

  const savePart = (part: Part) => {
    const inv = latest.current.inventory;
    change({ ...inv, parts: [...inv.parts.filter((p) => p.id !== part.id), part] });
  };

  const adjust = (id: string, by: number) => {
    const part = latest.current.inventory.parts.find((p) => p.id === id);
    if (part) savePart({ ...part, qty: Math.max(0, part.qty + by), updatedAt: Date.now() });
  };

  const removePart = (id: string) => {
    const inv = latest.current.inventory;
    change({
      parts: inv.parts.filter((p) => p.id !== id),
      deleted: { ...inv.deleted, [id]: Date.now() },
    });
  };

  const exportBackup = () => {
    const url = URL.createObjectURL(
      new Blob([serialize(latest.current.inventory)], { type: "application/json" }),
    );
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
      const backup = parseInventory(await file.text());
      change(restore(latest.current.inventory, backup));
      setError("");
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
            await writes.current;
            onLock();
          }}
        >
          lock
        </button>
      </div>

      <div className={s.head}>
        <h1 className="page-title">Arsenal</h1>
        <button type="button" className="btn-signal" onClick={() => setEditing("new")}>
          Add part
        </button>
      </div>

      {error && <p role="alert" className={s.error}>{error}</p>}

      {vault.aiCode && (
        <ArsenalAssistant
          code={vault.aiCode}
          parts={parts}
          onApply={(proposals) => change(applyProposals(latest.current.inventory, proposals))}
        />
      )}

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
          Nothing here yet. Add your first part, or import a backup below.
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
                  <button type="button" className={s.name} onClick={() => setEditing(p)}>
                    {p.name}
                  </button>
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
                <div className={s.qty}>
                  <button
                    type="button"
                    aria-label={`Use one ${p.name}`}
                    disabled={p.qty === 0}
                    onClick={() => adjust(p.id, -1)}
                  >
                    −
                  </button>
                  <span className={isLow(p) ? s.low : undefined}>
                    {p.qty}
                    {isLow(p) && <small>low</small>}
                  </span>
                  <button type="button" aria-label={`Add one ${p.name}`} onClick={() => adjust(p.id, 1)}>
                    +
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <div className={s.foot}>
        <button type="button" className={s.quiet} onClick={() => setShowSync(true)}>
          {vault.sync ? "sync settings" : "set up sync"}
        </button>
        {vault.sync && (
          <button type="button" className={s.quiet} onClick={runSync}>
            sync now
          </button>
        )}
        <button type="button" className={s.quiet} onClick={() => setShowAi(true)}>
          {vault.aiCode ? "assistant settings" : "set up assistant"}
        </button>
        <button type="button" className={s.quiet} onClick={exportBackup}>
          export
        </button>
        <label className={s.quiet}>
          import
          <input type="file" accept="application/json,.json" onChange={importBackup} className="sr-only" />
        </label>
        <span role="status" className={s.status}>
          {vault.sync ? status : "saved on this device only"}
        </span>
      </div>

      {editing && (
        <PartDialog
          part={editing === "new" ? null : editing}
          defaultCategory={activeCategory}
          categories={categories}
          locations={locations}
          onSave={savePart}
          onDelete={removePart}
          onClose={() => setEditing(null)}
        />
      )}
      {showSync && (
        <SyncDialog
          vault={vault}
          onConnect={(sync) => {
            store({ ...latest.current, sync });
            runSync();
          }}
          onDisconnect={() => {
            window.clearTimeout(timer.current);
            store({ ...latest.current, sync: null });
            setError("");
          }}
          onClose={() => setShowSync(false)}
        />
      )}
      {showAi && (
        <AssistantDialog
          connected={Boolean(vault.aiCode)}
          onSave={(aiCode) => store({ ...latest.current, aiCode })}
          onClose={() => setShowAi(false)}
        />
      )}
    </div>
  );
}

// ─── Dialogs ─────────────────────────────────────────────────────────────────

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

function SyncDialog({
  vault,
  onConnect,
  onDisconnect,
  onClose,
}: {
  vault: Vault;
  onConnect: (sync: { repo: string; token: string }) => void;
  onDisconnect: () => void;
  onClose: () => void;
}) {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const sync = {
      repo: String(data.get("repo")).trim(),
      token: String(data.get("token")).trim() || (vault.sync?.token ?? ""),
    };
    setError("");
    setBusy(true);
    try {
      await checkRepo(sync);
      onConnect(sync);
      onClose();
    } catch (err) {
      setError(message(err));
      setBusy(false);
    }
  };

  return (
    <Dialog title="Sync with GitHub" onClose={onClose}>
      <ol className={s.steps}>
        <li>
          Create a{" "}
          <a href="https://github.com/new" target="_blank" rel="noopener noreferrer" className="inline-link">
            new private repo
          </a>
          , for example <code>arsenal-data</code>.
        </li>
        <li>
          Create a{" "}
          <a
            href="https://github.com/settings/personal-access-tokens/new"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-link"
          >
            fine-grained token
          </a>{" "}
          for only that repo, with Contents set to read and write.
        </li>
      </ol>
      <form onSubmit={submit} className={s.form}>
        <Field wide label="repo (owner/name)" name="repo" required pattern="[\w.\-]+/[\w.\-]+" title="owner/name" autoComplete="off" defaultValue={vault.sync?.repo} placeholder="you/arsenal-data" />
        <Field wide label={vault.sync ? "token (leave empty to keep)" : "token"} name="token" type="password" autoComplete="off" required={!vault.sync} placeholder="github_pat_…" />
        {error && <p role="alert" className={`${s.error} ${s.wide}`}>{error}</p>}
        <div className={`${s.actions} ${s.wide}`}>
          <button type="submit" disabled={busy} className="btn-plain">
            {busy ? "checking…" : vault.sync ? "save" : "connect"}
          </button>
          <button type="button" className={s.quiet} onClick={onClose}>cancel</button>
          {vault.sync && (
            <button
              type="button"
              className={`${s.quiet} ${s.delete}`}
              onClick={() => {
                onDisconnect();
                onClose();
              }}
            >
              disconnect
            </button>
          )}
        </div>
      </form>
    </Dialog>
  );
}

function AssistantDialog({
  connected,
  onSave,
  onClose,
}: {
  connected: boolean;
  onSave: (code: string | undefined) => void;
  onClose: () => void;
}) {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const code = String(new FormData(e.currentTarget).get("code")).trim();
    setError("");
    setBusy(true);
    try {
      await checkCode(code);
      onSave(code);
      onClose();
    } catch (err) {
      setError(message(err));
      setBusy(false);
    }
  };

  return (
    <Dialog title="Assistant" onClose={onClose}>
      <p className={s.panelNote}>
        Finds parts, sorts them and adds pasted lists. Your parts list goes to Google&apos;s Gemma
        model on Cloudflare with each question. Nothing is changed until you approve it.
      </p>
      <form onSubmit={submit} className={s.form}>
        <Field wide label="access code" name="code" type="password" autoComplete="off" required autoFocus pattern="[\x21-\x7e]+" title="The code has no spaces" />
        {error && <p role="alert" className={`${s.error} ${s.wide}`}>{error}</p>}
        <div className={`${s.actions} ${s.wide}`}>
          <button type="submit" disabled={busy} className="btn-plain">
            {busy ? "checking…" : "turn on"}
          </button>
          <button type="button" className={s.quiet} onClick={onClose}>cancel</button>
          {connected && (
            <button
              type="button"
              className={`${s.quiet} ${s.delete}`}
              onClick={() => {
                onSave(undefined);
                onClose();
              }}
            >
              turn off
            </button>
          )}
        </div>
      </form>
    </Dialog>
  );
}
