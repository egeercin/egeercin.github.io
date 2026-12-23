import { DurableObject } from "cloudflare:workers";
import { Counts, networkOf, type Refusal } from "./counts.ts";
import { LIMITS } from "./config.ts";

const utcDay = () => new Date().toISOString().slice(0, 10);

export type Ticket = { day: string; who: string[]; left: number } | { refused: Refusal };

/** Message counts for one UTC day. One object holds them all, so two requests can't both take the last message. */
export class Limits extends DurableObject<Env> {
  private readonly counts: Counts;

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    this.counts = new Counts((query, ...binds) => ctx.storage.sql.exec(query, ...binds).toArray());
  }

  /** The caller's network, hashed with a salt that is thrown away when the day ends. */
  private async network(ip: string): Promise<string> {
    if ((await this.ctx.storage.getAlarm()) === null) {
      await this.ctx.storage.setAlarm(new Date().setUTCHours(24, 1, 0, 0));
    }
    const salt = this.counts.salt(utcDay(), () => crypto.randomUUID());
    const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(salt + networkOf(ip)));
    return new Uint8Array(hash).toHex();
  }

  async takeChat(session: string, ip: string): Promise<Ticket> {
    const network = await this.network(ip);
    return this.take([
      [`session:${session}`, LIMITS.perSession, "session"],
      [`network:${network}`, LIMITS.perNetworkPerDay, "network"],
      ["all", LIMITS.perDay, "day"],
    ]);
  }

  async takeArsenal(): Promise<Ticket> {
    return this.take([["all", LIMITS.perDay, "day"]]);
  }

  private take(accounts: [who: string, cap: number, refusal: Refusal][]): Ticket {
    const day = utcDay();
    const taken = this.counts.take(day, accounts);
    return "refused" in taken ? taken : { day, who: accounts.map(([who]) => who), left: taken.left };
  }

  /** A message that got no answer doesn't count. */
  async giveBack(day: string, who: string[]): Promise<void> {
    if (day === utcDay()) this.counts.giveBack(day, who);
  }

  /** Counted before the code is checked, so guesses sent together can't slip past the limit. */
  async tryCode(ip: string): Promise<Ticket> {
    return this.take([[`code:${await this.network(ip)}`, LIMITS.wrongCodesPerDay, "network"]]);
  }

  override async alarm() {
    this.counts.forgetBefore(utcDay());
  }
}
