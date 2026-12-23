/**
 * Storage for the private parts inventory at /arsenal.
 *
 * The site is static and public, so nothing here can act as a server-side
 * login. Instead no inventory data ships with the site:
 *   - on each device it lives in localStorage, encrypted with a passphrase
 *     (PBKDF2 → AES-GCM), along with the GitHub token if sync is on;
 *     The assistant's access code is kept there too;
 *   - optionally it syncs to arsenal.json in a private GitHub repo.
 * Devices are merged part by part: the most recent edit of each part wins.
 */

export interface Part {
  id: string;
  name: string;
  category: string;
  spec: string;
  partNumber: string;
  location: string;
  qty: number;
  /** Flag the part when qty is at or below this. 0 = never. */
  lowAt: number;
  link: string;
  notes: string;
  updatedAt: number;
}

export interface Inventory {
  parts: Part[];
  /** id → time of deletion, so a delete reaches other devices. */
  deleted: Record<string, number>;
}

export interface SyncConfig {
  repo: string;
  token: string;
}

export interface Vault {
  inventory: Inventory;
  sync: SyncConfig | null;
  /** Access code for the assistant (lib/assistant.ts). Kept on this device, never synced. */
  aiCode?: string;
}

export const emptyVault = (): Vault => ({ inventory: { parts: [], deleted: {} }, sync: null });

export const isLow = (p: Part) => p.lowAt > 0 && p.qty <= p.lowAt;

/** Only http(s) links are ever rendered as links. */
export const safeLink = (link: string) => (/^https?:\/\//i.test(link) ? link : null);

// ─── Inventory ───────────────────────────────────────────────────────────────

const text = (v: unknown) => (typeof v === "string" ? v.trim() : "");
const count = (v: unknown) => {
  const n = Math.floor(Number(v));
  return Number.isFinite(n) && n > 0 ? n : 0;
};

function cleanPart(raw: unknown): Part | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const name = text(r.name);
  if (!name) return null;
  return {
    id: text(r.id) || crypto.randomUUID(),
    name,
    category: text(r.category),
    spec: text(r.spec),
    partNumber: text(r.partNumber),
    location: text(r.location),
    qty: count(r.qty),
    lowAt: count(r.lowAt),
    link: text(r.link),
    notes: text(r.notes),
    updatedAt: count(r.updatedAt),
  };
}

export function parseInventory(json: string): Inventory {
  const raw = JSON.parse(json);
  if (!raw || !Array.isArray(raw.parts)) throw new Error("That file isn't an arsenal backup.");
  const deleted: Record<string, number> = {};
  for (const [id, at] of Object.entries(raw.deleted ?? {})) deleted[id] = count(at);
  return { parts: raw.parts.map(cleanPart).filter((p: Part | null) => p !== null), deleted };
}

/** Stable text form: equal inventories always serialise identically. */
export function serialize(inv: Inventory): string {
  const byId = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);
  return JSON.stringify(
    {
      parts: [...inv.parts].sort((a, b) => byId(a.id, b.id)),
      deleted: Object.fromEntries(
        Object.entries(inv.deleted).sort(([a], [b]) => byId(a, b)),
      ),
    },
    null,
    2,
  );
}

export function merge(a: Inventory, b: Inventory): Inventory {
  const deleted = { ...a.deleted };
  for (const [id, at] of Object.entries(b.deleted)) deleted[id] = Math.max(at, deleted[id] ?? 0);

  const parts = new Map<string, Part>();
  for (const p of [...a.parts, ...b.parts]) {
    const other = parts.get(p.id);
    const wins =
      !other ||
      p.updatedAt > other.updatedAt ||
      // same instant: any rule works, as long as every device picks the same one
      (p.updatedAt === other.updatedAt && JSON.stringify(p) > JSON.stringify(other));
    if (wins) parts.set(p.id, p);
  }
  return {
    parts: [...parts.values()].filter((p) => p.updatedAt > (deleted[p.id] ?? -1)),
    deleted,
  };
}

/** Bring back a backup: restores missing parts, keeps whichever edit is newer. */
export function restore(current: Inventory, backup: Inventory): Inventory {
  const have = new Set(current.parts.map((p) => p.id));
  const now = Date.now();
  return merge(current, {
    // a missing part may have been deleted since; re-stamp it so it comes back
    parts: backup.parts.map((p) => (have.has(p.id) ? p : { ...p, updatedAt: now })),
    deleted: {},
  });
}

// ─── Encrypted storage on this device ────────────────────────────────────────

export const STORAGE_KEY = "arsenal.vault";
const ITERATIONS = 600_000;

export interface VaultKey {
  key: CryptoKey;
  salt: string;
}

function toBase64(bytes: Uint8Array): string {
  let s = "";
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s);
}

function fromBase64(s: string): Uint8Array<ArrayBuffer> {
  return Uint8Array.from(atob(s.replace(/\s/g, "")), (c) => c.charCodeAt(0));
}

/** Hands the unlocked vault from the login to /arsenal. Memory only. */
export const session: { current: { vault: Vault; key: VaultKey } | null } = { current: null };

export async function deriveKey(passphrase: string, salt?: string): Promise<VaultKey> {
  const saltBytes = salt ? fromBase64(salt) : crypto.getRandomValues(new Uint8Array(16));
  const base = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(passphrase),
    "PBKDF2",
    false,
    ["deriveKey"],
  );
  const key = await crypto.subtle.deriveKey(
    { name: "PBKDF2", hash: "SHA-256", salt: saltBytes, iterations: ITERATIONS },
    base,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
  return { key, salt: toBase64(saltBytes) };
}

export async function seal(vault: Vault, { key, salt }: VaultKey): Promise<string> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const data = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    key,
    new TextEncoder().encode(JSON.stringify(vault)),
  );
  return JSON.stringify({ v: 1, salt, iv: toBase64(iv), data: toBase64(new Uint8Array(data)) });
}

export const saltOf = (sealed: string): string => JSON.parse(sealed).salt;

/** Rejects if the passphrase is wrong. */
export async function open(sealed: string, { key }: VaultKey): Promise<Vault> {
  const { iv, data } = JSON.parse(sealed);
  const plain = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: fromBase64(iv) },
    key,
    fromBase64(data),
  );
  return JSON.parse(new TextDecoder().decode(plain));
}

// ─── Sync with a private GitHub repo ─────────────────────────────────────────

const FILE = "arsenal.json";

async function github(sync: SyncConfig, path: string, init?: RequestInit): Promise<Response> {
  try {
    return await fetch(`https://api.github.com/repos/${sync.repo}${path}`, {
      ...init,
      cache: "no-store",
      headers: {
        Accept: "application/vnd.github+json",
        Authorization: `Bearer ${sync.token}`,
      },
    });
  } catch {
    throw new Error("Couldn't reach GitHub. Changes are saved on this device.");
  }
}

function explain(status: number): Error {
  if (status === 401) return new Error("GitHub rejected the token. It may have expired.");
  if (status === 403) return new Error("The token needs read and write access to Contents.");
  if (status === 404) return new Error("Repo not found, or the token can't see it.");
  return new Error(`GitHub returned an error (${status}).`);
}

/** Refuses public repos: the synced file is readable JSON. */
export async function checkRepo(sync: SyncConfig): Promise<void> {
  const res = await github(sync, "");
  if (!res.ok) throw explain(res.status);
  if ((await res.json()).private !== true) {
    throw new Error("That repo is public. Use a private one, or anyone could read your parts.");
  }
}

/** Pull, merge with `local`, push if anything differs. Returns the merged result. */
export async function syncInventory(sync: SyncConfig, local: Inventory): Promise<Inventory> {
  for (let attempt = 0; attempt < 3; attempt++) {
    // checked every time, in case the repo was made public later
    await checkRepo(sync);
    const res = await github(sync, `/contents/${FILE}`);
    if (!res.ok && res.status !== 404) throw explain(res.status);

    let sha: string | undefined;
    let remote: Inventory = { parts: [], deleted: {} };
    if (res.ok) {
      const file = await res.json();
      // GitHub leaves the content out above 1 MB; never treat that as empty
      if (file.encoding !== "base64") throw new Error(`${FILE} is too large to sync.`);
      sha = file.sha;
      remote = parseInventory(new TextDecoder().decode(fromBase64(file.content)));
    }

    const merged = merge(local, remote);
    if (sha && serialize(merged) === serialize(remote)) return merged;

    const put = await github(sync, `/contents/${FILE}`, {
      method: "PUT",
      body: JSON.stringify({
        message: "Update arsenal",
        content: toBase64(new TextEncoder().encode(serialize(merged))),
        sha,
      }),
    });
    if (put.ok) return merged;
    // another device pushed in between: pull again and retry
    if (put.status !== 409 && put.status !== 422) throw explain(put.status);
  }
  throw new Error("Another device keeps updating. Try syncing again.");
}
