"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  STORAGE_KEY,
  deriveKey,
  emptyVault,
  open,
  saltOf,
  seal,
  session,
  type Vault,
  type VaultKey,
} from "@/lib/arsenal";
import s from "./Arsenal.module.css";

/** Login for /arsenal, shown over the home page particles. Browser only. */
export default function ArsenalGate({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const [isNew, setIsNew] = useState(() => !localStorage.getItem(STORAGE_KEY));
  const [pass, setPass] = useState("");
  const [again, setAgain] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const enter = (vault: Vault, key: VaultKey) => {
    session.current = { vault, key };
    router.push("/arsenal/");
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (isNew && pass.length < 10) return setError("Use at least 10 characters.");
    if (isNew && pass !== again) return setError("The passphrases don't match.");
    setBusy(true);
    try {
      const sealed = localStorage.getItem(STORAGE_KEY);
      if (isNew) {
        if (sealed) throw new Error("An arsenal was just created in another tab. Reload the page.");
        const key = await deriveKey(pass);
        const vault = emptyVault();
        localStorage.setItem(STORAGE_KEY, await seal(vault, key));
        enter(vault, key);
      } else {
        if (!sealed) throw new Error("Nothing is stored here any more. Reload the page.");
        const key = await deriveKey(pass, saltOf(sealed));
        const vault = await open(sealed, key).catch(() => {
          throw new Error("Wrong passphrase.");
        });
        enter(vault, key);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
      setBusy(false);
    }
  };

  return (
    <section className={s.panel} aria-labelledby="ar-title">
      <div className={s.panelHead}>
        <h2 id="ar-title">Arsenal</h2>
        <button type="button" className={s.quiet} onClick={onClose}>
          close
        </button>
      </div>
      {isNew && (
        <p className={s.panelNote}>
          Choose a passphrase for this device. It encrypts everything stored here and can&apos;t be
          recovered.
        </p>
      )}
      <form onSubmit={submit} className={s.gate}>
        <div>
          <label htmlFor="ar-pass" className="field-label">passphrase</label>
          <input
            id="ar-pass"
            type="password"
            autoFocus
            required
            autoComplete={isNew ? "new-password" : "current-password"}
            value={pass}
            onChange={(e) => setPass(e.target.value)}
            className="field"
          />
        </div>
        {isNew && (
          <div>
            <label htmlFor="ar-again" className="field-label">repeat passphrase</label>
            <input
              id="ar-again"
              type="password"
              required
              autoComplete="new-password"
              value={again}
              onChange={(e) => setAgain(e.target.value)}
              className="field"
            />
          </div>
        )}
        {error && <p role="alert" className={s.error}>{error}</p>}
        <div className={s.actions}>
          <button type="submit" disabled={busy} className="btn-signal">
            {busy ? "one moment…" : isNew ? "create" : "unlock"}
          </button>
          {!isNew && (
            <button
              type="button"
              className={s.quiet}
              onClick={() => {
                if (
                  window.confirm(
                    "Erase the arsenal on this device and start over? Anything not synced or exported is lost.",
                  )
                )
                {
                  localStorage.removeItem(STORAGE_KEY);
                  setPass("");
                  setError("");
                  setIsNew(true);
                }
              }}
            >
              forgot it? start over
            </button>
          )}
        </div>
      </form>
    </section>
  );
}
