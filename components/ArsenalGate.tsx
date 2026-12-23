"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { login, session } from "@/lib/arsenal";
import s from "./Arsenal.module.css";

/** Login for /arsenal, shown over the home page particles. The password decides admin or viewer. */
export default function ArsenalGate({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      session.current = await login(password);
      router.push("/arsenal/");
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
      <form onSubmit={submit} className={s.gate}>
        <div>
          <label htmlFor="ar-pass" className="field-label">password</label>
          <input
            id="ar-pass"
            type="password"
            autoFocus
            required
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="field"
          />
        </div>
        {error && <p role="alert" className={s.error}>{error}</p>}
        <div className={s.actions}>
          <button type="submit" disabled={busy} className="btn-signal">
            {busy ? "one moment…" : "unlock"}
          </button>
        </div>
      </form>
    </section>
  );
}
