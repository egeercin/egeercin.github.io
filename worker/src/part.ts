export interface Part {
  id: string;
  name: string;
  category: string;
  spec: string;
  partNumber: string;
  location: string;
  qty: number;
  lowAt: number;
  link: string;
  notes: string;
  updatedAt: number;
}

const MAX_AT_ONCE = 2_000;

const text = (v: unknown, max = 300) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const count = (v: unknown) => (Number.isFinite(Number(v)) ? Math.max(0, Math.floor(Number(v))) : 0);
const isId = (v: unknown): v is string => typeof v === "string" && /^[\w-]{1,64}$/.test(v);

/** Checks an edit from the site. Returns what is wrong with it when it can't be saved. */
export function cleanChange(raw: Record<string, unknown>): { put: Part[]; remove: string[] } | string {
  const put = raw.put ?? [];
  const remove = raw.remove ?? [];
  if (!Array.isArray(put) || !Array.isArray(remove) || !remove.every(isId)) return "Invalid request.";
  if (put.length + remove.length > MAX_AT_ONCE) return "That's too many parts at once.";
  const parts: Part[] = [];
  for (const p of put) {
    const name = text(p?.name);
    if (!isId(p?.id) || !name) return "Every part needs a name.";
    parts.push({
      id: p.id,
      name,
      category: text(p.category),
      spec: text(p.spec),
      partNumber: text(p.partNumber),
      location: text(p.location),
      qty: count(p.qty),
      lowAt: count(p.lowAt),
      link: text(p.link, 2_000),
      notes: text(p.notes, 4_000),
      updatedAt: count(p.updatedAt),
    });
  }
  return { put: parts, remove };
}
