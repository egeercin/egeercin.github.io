import { DatabaseSync } from "node:sqlite";
import { describe, expect, it, vi } from "vitest";
import { Counts, networkOf } from "../src/counts.ts";
import { askModel, worstCase, type Ask } from "../src/model.ts";
import { cleanChange, type Part } from "../src/part.ts";
import { isAllowed } from "../src/config.ts";
import { allowedChanges, chatPrompt, inventoryText, readMessages, sortChanges, withIds } from "../src/prompts.ts";

const counts = () => {
  const db = new DatabaseSync(":memory:");
  return new Counts((q, ...b) => db.prepare(q).all(...b) as Record<string, unknown>[]);
};

describe("message limits", () => {
  it("stops a session at its cap and takes nothing when any limit is reached", () => {
    const c = counts();
    const take = (s: string) => c.take("d", [[s, 2, "session"], ["all", 3, "day"]]);
    expect(take("a")).toEqual({ left: 1 });
    expect(take("a")).toEqual({ left: 0 });
    expect(take("a")).toEqual({ refused: "session" });
    expect(c.used("d", "all")).toBe(2);
    expect(take("b")).toEqual({ left: 0 });
    expect(take("b")).toEqual({ refused: "day" });
    expect(c.used("d", "b")).toBe(1);
  });

  it("gives back unanswered messages, starts each day fresh and forgets old days", () => {
    const c = counts();
    c.take("2026-12-22", [["a", 1, "session"]]);
    c.giveBack("2026-12-22", ["a"]);
    expect(c.take("2026-12-22", [["a", 1, "session"]])).toEqual({ left: 0 });
    expect(c.take("2026-12-23", [["a", 1, "session"]])).toEqual({ left: 0 });
    expect(c.salt("2026-12-22", () => "x")).toBe("x");
    expect(c.salt("2026-12-22", () => "y")).toBe("x");
    c.forgetBefore("2026-12-23");
    expect(c.used("2026-12-22", "a")).toBe(0);
    expect(c.used("2026-12-23", "a")).toBe(1);
    expect(c.salt("2026-12-22", () => "y")).toBe("y");
  });

  it("treats an IPv6 /64 as one network", () => {
    expect(networkOf("2001:db8:0:1:aaaa::1")).toBe(networkOf("2001:0db8:0000:0001:bbbb:0:0:2"));
    expect(networkOf("2001:db8::1")).not.toBe(networkOf("2001:db8:0:1::1"));
    expect(networkOf("1.2.3.4")).toBe("1.2.3.4");
  });
});

describe("the shared allowance", () => {
  const ask: Ask = { messages: [{ role: "user", content: "hi" }], max_tokens: 100, temperature: 0 };
  const shared = (day: string | null = "d") => ({ reserveModel: vi.fn(async () => day), settleModel: vi.fn(async () => {}) });
  const ok = { choices: [{ message: { content: " hello " }, finish_reason: "stop" }], usage: { neurons: 2 } };

  it("reserves the worst case, then settles at the real cost", async () => {
    const s = shared();
    expect(await askModel(async () => ok, s, ask)).toEqual({ text: "hello", cut: false });
    expect(s.reserveModel).toHaveBeenCalledWith(worstCase(ask));
    expect(s.settleModel).toHaveBeenCalledWith("d", worstCase(ask), 2);
  });

  it("never calls the model when the allowance is spent or can't be read", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const run = vi.fn();
    expect(await askModel(run, shared(null), ask)).toEqual({ failed: "spent" });
    const down = { ...shared(), reserveModel: vi.fn(async () => { throw new Error("down"); }) };
    expect(await askModel(run, down, ask)).toEqual({ failed: "error" });
    expect(run).not.toHaveBeenCalled();
  });

  it("keeps the reservation when a call fails or hangs", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const s = shared();
    expect(await askModel(async () => { throw new Error("3036: used up"); }, s, ask)).toEqual({ failed: "spent" });
    expect(await askModel(() => new Promise(() => {}), s, ask, 10)).toEqual({ failed: "error" });
    expect(s.settleModel).not.toHaveBeenCalled();
  });
});

describe("what the model is sent", () => {
  it("keeps recent turns, starting with the visitor", () => {
    const m = (role: string, content: string) => ({ role, content });
    expect(readMessages([m("user", "a"), m("assistant", "b"), m("user", " c ")], 10, 2)).toEqual([m("user", "c")]);
    expect(readMessages([m("system", "x"), m("user", "c")], 10, 5)[0]!.role).toBe("user");
    for (const bad of [null, [], [m("assistant", "b")], [m("user", "  ")], [m("user", "x".repeat(11))], [null]]) {
      expect(() => readMessages(bad, 10, 5)).toThrow();
    }
  });

  it("puts one part on each line, whatever its text holds", () => {
    expect(inventoryText([{ name: "a|b\nc", qty: 3 }, {}] as Part[])).toBe("1|a b c|||||3|\n2|||||||");
    expect(() => inventoryText(Array(2000).fill({ name: "x".repeat(100) } as Part))).toThrow(/too many/);
  });

  it("lets through only the changes that were asked for", () => {
    const update = { op: "update", ref: 1, set: { category: "Motors", qty: 9 } };
    const remove = { op: "delete", ref: 2 };
    const all = [update, remove, { op: "update", ref: 3, set: { qty: 1 } }, null];
    expect(allowedChanges("question", all)).toEqual([]);
    expect(allowedChanges("sort", all)).toEqual([]);
    const groups = [{ category: "Motors", refs: [1, 4] }, { category: 3, refs: [2] }, null];
    expect(sortChanges("sort", groups)).toEqual([
      { op: "update", ref: 1, set: { category: "Motors" } },
      { op: "update", ref: 4, set: { category: "Motors" } },
    ]);
    expect(sortChanges("question", groups)).toEqual([]);
    expect(allowedChanges("merge", [update, remove])).toEqual([update, remove]);
    expect(allowedChanges("add", [remove])).toEqual([]);
    expect(allowedChanges("toString", all)).toEqual([]);
    expect(allowedChanges("merge", "x")).toEqual([]);
  });

  it("turns line numbers into part ids, dropping ones that don't exist", () => {
    const parts = [{ id: "a" }, { id: "b" }] as Part[];
    expect(withIds([{ op: "delete", ref: 2 }, { op: "delete", ref: 9 }, { op: "update" }, { op: "add", set: { name: "x" } }], parts))
      .toEqual([{ op: "delete", id: "b" }, { op: "add", set: { name: "x" } }]);
  });

  it("tells the public chat about every project", () => {
    expect(chatPrompt).toContain("Hey Vital");
    expect(chatPrompt).toContain("Keychain Music Controller");
    expect(chatPrompt.length).toBeLessThan(16_000);
  });
});

describe("edits to the parts list", () => {
  it("keeps known fields, tidied, and nothing else", () => {
    const out = cleanChange({ put: [{ id: "a", name: " LED ", qty: "3.7", lowAt: -2, extra: 1 }], remove: ["b"] });
    expect(out).toEqual({
      put: [{ id: "a", name: "LED", category: "", spec: "", partNumber: "", location: "", qty: 3, lowAt: 0, link: "", notes: "", updatedAt: 0 }],
      remove: ["b"],
    });
  });

  it("refuses edits it can't save", () => {
    for (const bad of [{ put: "x" }, { put: [null] }, { put: [{ id: "a", name: " " }] }, { put: [{ id: "a b", name: "x" }] }, { remove: [1] }, { remove: Array(2001).fill("a") }]) {
      expect(typeof cleanChange(bad)).toBe("string");
    }
  });
});

it("answers only the site and local copies of it", () => {
  expect(isAllowed("https://egeercin.space")).toBe(true);
  expect(isAllowed("https://egeercin.github.io")).toBe(true);
  expect(isAllowed("http://localhost:3001")).toBe(true);
  for (const bad of ["", "null", "https://egeercin.github.io.evil.com", "http://localhost:3000.evil.com", "http://egeercin.github.io", "http://egeercin.space", "https://egeercin.space.evil.com"]) {
    expect(isAllowed(bad)).toBe(false);
  }
});
