import { DurableObject } from "cloudflare:workers";
import { cleanChange, type Part } from "./part.ts";

/** The parts list. One object holds it all; each part is one row, so the latest edit of a part wins. */
export class Arsenal extends DurableObject<Env> {
  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    ctx.storage.sql.exec("CREATE TABLE IF NOT EXISTS parts (id TEXT PRIMARY KEY, data TEXT NOT NULL) WITHOUT ROWID");
  }

  async list(): Promise<Part[]> {
    return this.ctx.storage.sql
      .exec<{ data: string }>("SELECT data FROM parts ORDER BY id")
      .toArray()
      .map((r) => JSON.parse(r.data) as Part);
  }

  /** All or nothing. Returns why not, or null when saved. */
  async change(raw: Record<string, unknown>): Promise<string | null> {
    const change = cleanChange(raw);
    if (typeof change === "string") return change;
    const { sql } = this.ctx.storage;
    return this.ctx.storage.transactionSync(() => {
      for (const id of change.remove) sql.exec("DELETE FROM parts WHERE id = ?", id);
      for (const p of change.put) sql.exec("INSERT OR REPLACE INTO parts VALUES (?, ?)", p.id, JSON.stringify(p));
      return null;
    });
  }
}
