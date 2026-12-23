/** Daily counts over any SQLite: the Durable Object's own when hosted, Node's in tests. */
export type Sql = (query: string, ...binds: (string | number)[]) => Record<string, unknown>[];

/** Which limit was reached. */
export type Refusal = "session" | "network" | "day";

export class Counts {
  private readonly sql: Sql;

  constructor(sql: Sql) {
    this.sql = sql;
    sql("CREATE TABLE IF NOT EXISTS usage (day TEXT, who TEXT, n INTEGER NOT NULL, PRIMARY KEY (day, who)) WITHOUT ROWID");
    sql("CREATE TABLE IF NOT EXISTS salts (day TEXT PRIMARY KEY, salt TEXT NOT NULL) WITHOUT ROWID");
  }

  used(day: string, who: string): number {
    return Number(this.sql("SELECT n FROM usage WHERE day = ? AND who = ?", day, who)[0]?.n ?? 0);
  }

  private add(day: string, who: string, n: number) {
    this.sql("INSERT INTO usage VALUES (?, ?, ?) ON CONFLICT DO UPDATE SET n = n + excluded.n", day, who, n);
  }

  /** Take one from every account, or none if any is empty. `left` is the smallest remainder. */
  take(day: string, accounts: [who: string, cap: number, refusal: Refusal][]): { left: number } | { refused: Refusal } {
    let left = Infinity;
    for (const [who, cap, refused] of accounts) {
      const rest = cap - this.used(day, who);
      if (rest <= 0) return { refused };
      left = Math.min(left, rest - 1);
    }
    for (const [who] of accounts) this.add(day, who, 1);
    return { left };
  }

  giveBack(day: string, who: string[]) {
    for (const w of who) this.add(day, w, -1);
  }

  salt(day: string, fresh: () => string): string {
    this.sql("INSERT OR IGNORE INTO salts VALUES (?, ?)", day, fresh());
    return String(this.sql("SELECT salt FROM salts WHERE day = ?", day)[0]!.salt);
  }

  forgetBefore(day: string) {
    this.sql("DELETE FROM usage WHERE day < ?", day);
    this.sql("DELETE FROM salts WHERE day < ?", day);
  }
}

/** An IPv4 address, or an IPv6 address's /64: one household has a whole /64 to itself. */
export function networkOf(ip: string): string {
  if (!ip.includes(":")) return ip;
  const [head = "", tail] = ip.toLowerCase().split("::");
  const left = head.split(":").filter(Boolean);
  const right = tail?.split(":").filter(Boolean) ?? [];
  const gap = tail === undefined ? 0 : Math.max(0, 8 - left.length - right.length);
  return [...left, ...Array<string>(gap).fill("0"), ...right]
    .slice(0, 4)
    .map((g) => g.replace(/^0+(?=.)/, ""))
    .join(":");
}
