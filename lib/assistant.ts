/**
 * Calls the site's AI Worker (worker/), which holds the model and the limits.
 * The public chat knows only what the site shows. The arsenal assistant gets
 * the parts list with each question and can only propose changes.
 */
import type { Inventory, Part } from "@/lib/arsenal";

const URL = process.env.NEXT_PUBLIC_AI_URL ?? "https://egeercin-ai.skulegames.workers.dev";

export interface Message {
  role: "user" | "assistant";
  content: string;
}

export class AssistantError extends Error {
  /** Set when a limit was reached, so asking again won't help. */
  limit?: string;
}

async function call<T>(path: string, init?: RequestInit): Promise<T> {
  let res: Response;
  try {
    res = await fetch(URL + path, init);
  } catch {
    throw new AssistantError("Couldn't reach the assistant. Check your connection and try again.");
  }
  const body = await res.json().catch(() => null);
  if (res.ok && body) return body;
  const error = new AssistantError(body?.error ?? "The assistant couldn't answer. Try again in a moment.");
  error.limit = body?.limit;
  throw error;
}

export const askSite = (session: string, messages: Message[]) =>
  call<{ reply: string; left: number }>("/chat", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ session, messages }),
  });

// ─── Arsenal ─────────────────────────────────────────────────────────────────

const auth = (code: string) => ({ Authorization: `Bearer ${code}` });

/** Rejects if the access code is wrong. Uses no messages. */
export const checkCode = (code: string) => call<{ ok: true }>("/arsenal", { headers: auth(code) });

type Fields = Partial<Pick<Part, "name" | "category" | "spec" | "partNumber" | "location" | "notes" | "qty">>;

export type Proposal =
  | { op: "add"; set: Fields & { name: string } }
  | { op: "update"; id: string; set: Fields }
  | { op: "delete"; id: string };

export async function askArsenal(code: string, messages: Message[], parts: Part[]) {
  const sent = parts.map(({ name, category, spec, partNumber, location, qty, notes }) => ({
    name, category, spec, partNumber, location, qty, notes,
  }));
  const { reply, changes } = await call<{ reply: string; changes: unknown[] }>("/arsenal", {
    method: "POST",
    headers: { ...auth(code), "Content-Type": "application/json" },
    body: JSON.stringify({ messages, parts: sent }),
  });
  return { reply, proposals: readProposals(changes, parts) };
}

const TEXT = ["name", "category", "spec", "partNumber", "location", "notes"] as const;

/** Keep only changes that make sense for these parts. The model's `ref` is a part's place in the list, from 1. */
export function readProposals(changes: unknown[], parts: Part[]): Proposal[] {
  const seen = new Set<string>();
  return changes.flatMap((raw): Proposal[] => {
    const c = raw as { op?: unknown; ref?: unknown; set?: Record<string, unknown> } | null;
    const part = parts[Number(c?.ref) - 1];
    const set: Fields = {};
    for (const f of TEXT) {
      const v = c?.set?.[f];
      if (typeof v !== "string" || /^\s*(unknown|n\/a|none)?\s*$/i.test(v)) continue;
      if (v.trim() !== part?.[f] || c?.op === "add") set[f] = v.trim();
    }
    const qty = c?.set?.qty;
    if (Number.isInteger(qty) && (qty as number) >= 0 && (c?.op === "add" || qty !== part?.qty)) {
      set.qty = qty as number;
    }

    if (c?.op === "add") return set.name ? [{ op: "add", set: { ...set, name: set.name } }] : [];
    if (!part || seen.has(part.id)) return []; // one change per part
    if (c?.op === "delete") {
      seen.add(part.id);
      return [{ op: "delete", id: part.id }];
    }
    if (c?.op !== "update" || Object.keys(set).length === 0) return [];
    seen.add(part.id);
    return [{ op: "update", id: part.id, set }];
  });
}

/** Make the approved changes. Parts deleted since the question was asked are left alone. */
export function applyProposals(inv: Inventory, proposals: Proposal[]): Inventory {
  const now = Date.now();
  const parts = new Map(inv.parts.map((p) => [p.id, p]));
  const deleted = { ...inv.deleted };
  for (const p of proposals) {
    if (p.op === "add") {
      const id = crypto.randomUUID();
      parts.set(id, {
        id, category: "", spec: "", partNumber: "", location: "", qty: 1, lowAt: 0, link: "", notes: "",
        ...p.set,
        updatedAt: now,
      });
      continue;
    }
    const part = parts.get(p.id);
    if (!part) continue;
    if (p.op === "update") parts.set(p.id, { ...part, ...p.set, updatedAt: now });
    else {
      parts.delete(p.id);
      deleted[p.id] = now;
    }
  }
  return { parts: [...parts.values()], deleted };
}
