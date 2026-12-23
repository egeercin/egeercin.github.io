/**
 * The two assistants. Both run in the site's Worker, which holds the model and
 * the limits. The public chat knows only what the site shows. The arsenal's
 * knows the parts list, and can only propose changes.
 */
import type { Change, Part } from "@/lib/arsenal";
import { call } from "@/lib/worker";

export interface Message {
  role: "user" | "assistant";
  content: string;
}

export const askSite = (session: string, messages: Message[]) =>
  call<{ reply: string; left: number }>("/chat", { body: { session, messages } });

// ─── Arsenal ─────────────────────────────────────────────────────────────────

type Fields = Partial<Pick<Part, "name" | "category" | "spec" | "partNumber" | "location" | "notes" | "qty">>;

export type Proposal =
  | { op: "add"; set: Fields & { name: string } }
  | { op: "update"; id: string; set: Fields }
  | { op: "delete"; id: string };

/** The Worker reads the parts list itself, and never sends changes to a viewer. */
export async function askArsenal(password: string, messages: Message[], parts: Part[]) {
  const { reply, changes } = await call<{ reply: string; changes: unknown[] }>("/arsenal/ask", {
    password,
    body: { messages },
  });
  return { reply, proposals: readProposals(changes, parts) };
}

const TEXT = ["name", "category", "spec", "partNumber", "location", "notes"] as const;

/** Keep only changes that make sense for these parts. */
export function readProposals(changes: unknown[], parts: Part[]): Proposal[] {
  const seen = new Set<string>();
  return changes.flatMap((raw): Proposal[] => {
    const c = raw as { op?: unknown; id?: unknown; set?: Record<string, unknown> } | null;
    const part = parts.find((p) => p.id === c?.id);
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

/** The approved proposals as one edit. Parts deleted since the question was asked are left alone. */
export function toChange(proposals: Proposal[], parts: Part[]): Change {
  const updatedAt = Date.now();
  const put: Part[] = [];
  const remove: string[] = [];
  for (const p of proposals) {
    if (p.op === "delete") remove.push(p.id);
    else if (p.op === "add") {
      put.push({
        id: crypto.randomUUID(), category: "", spec: "", partNumber: "", location: "", qty: 1, lowAt: 0, link: "", notes: "",
        ...p.set,
        updatedAt,
      });
    } else {
      const part = parts.find((x) => x.id === p.id);
      if (part) put.push({ ...part, ...p.set, updatedAt });
    }
  }
  return { put, remove };
}
