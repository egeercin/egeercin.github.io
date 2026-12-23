/**
 * The private parts list at /arsenal. It lives in the site's Worker, which
 * checks the password on every request:
 *   - the admin password can search, ask and edit;
 *   - the viewer password can search and ask.
 * Nothing is kept on the device, so leaving or reloading the page locks it.
 */
import { call } from "@/lib/worker";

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

export interface Change {
  put?: Part[];
  /** Ids of parts to delete. */
  remove?: string[];
}

export interface Session {
  password: string;
  role: "admin" | "viewer";
  parts: Part[];
}

/** Hands the login over to /arsenal. Memory only. */
export const session: { current: Session | null } = { current: null };

/** Rejects if the password is neither of the two. */
export async function login(password: string): Promise<Session> {
  return { password, ...(await call<Omit<Session, "password">>("/arsenal", { password })) };
}

export const saveChange = (password: string, change: Change) =>
  call<{ ok: true }>("/arsenal/parts", { password, body: change });

export function applyChange(parts: Part[], { put = [], remove = [] }: Change): Part[] {
  const next = new Map(parts.map((p) => [p.id, p]));
  for (const id of remove) next.delete(id);
  for (const p of put) next.set(p.id, p);
  return [...next.values()];
}

export const isLow = (p: Part) => p.lowAt > 0 && p.qty <= p.lowAt;

/** Only http(s) links are ever rendered as links. */
export const safeLink = (link: string) => (/^https?:\/\//i.test(link) ? link : null);

// ─── Backups ─────────────────────────────────────────────────────────────────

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

export const toBackup = (parts: Part[]) => JSON.stringify({ parts }, null, 2);

/** What a backup would bring back: missing parts, and any it has a newer edit of. */
export function fromBackup(json: string, current: Part[]): Part[] {
  const raw = JSON.parse(json);
  if (!raw || !Array.isArray(raw.parts)) throw new Error("That file isn't an arsenal backup.");
  const have = new Map(current.map((p) => [p.id, p.updatedAt]));
  return (raw.parts as unknown[])
    .map(cleanPart)
    .filter((p): p is Part => p !== null)
    .filter((p) => p.updatedAt > (have.get(p.id) ?? -1));
}
