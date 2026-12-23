/**
 * What the static site can't do itself: the public chat about Ege's work, and
 * the arsenal, a private parts list with an assistant.
 *
 *   POST /chat           { session, messages }  → { reply, left }
 *   GET  /arsenal                               → { role, parts }
 *   POST /arsenal/parts  { put, remove }        → { ok }              admin only
 *   POST /arsenal/ask    { messages }           → { reply, changes }  viewers get no changes
 *
 * Arsenal requests carry one of the two passwords, checked every time, so
 * hiding buttons on the site is never what protects the list. Errors are
 * { error }, worded to be shown as they are. Questions are never stored or
 * logged. See README.md for the limits.
 */
import { LIMITS, SIZES, isAllowed } from "./config.ts";
import type { Refusal } from "./counts.ts";
import type { Ticket } from "./limits.ts";
import { askModel, type Answer, type Ask, type SharedAllowance } from "./model.ts";
import { BadRequest, allowedChanges, arsenalFormat, arsenalPrompt, chatPrompt, inventoryText, readMessages, sortChanges, viewerPrompt, withIds } from "./prompts.ts";

export { Limits } from "./limits.ts";
export { Arsenal } from "./parts.ts";

const REFUSED: Record<Refusal, string> = {
  session: `That's all ${LIMITS.perSession} messages for this visit. For anything else, use the contact page.`,
  network: "Your network has used its messages for today. Try again tomorrow, or use the contact page.",
  day: "The assistant has answered all it can today. It's back at midnight UTC.",
};
const FAILED = { spent: REFUSED.day, error: "The assistant couldn't answer. Try again in a moment." };

async function readJson(req: Request): Promise<Record<string, unknown>> {
  if (Number(req.headers.get("Content-Length") ?? 0) > SIZES.bodyBytes) throw new BadRequest("That's too long.");
  // The header can be missing, so count while reading too.
  const chunks: string[] = [];
  let size = 0;
  const decoder = new TextDecoder();
  for await (const chunk of req.body ?? []) {
    size += chunk.byteLength;
    if (size > SIZES.bodyBytes) throw new BadRequest("That's too long.");
    chunks.push(decoder.decode(chunk, { stream: true }));
  }
  try {
    const body: unknown = JSON.parse(chunks.join("") + decoder.decode());
    if (body && typeof body === "object") return body as Record<string, unknown>;
  } catch {
    // answered below
  }
  throw new BadRequest("Invalid request.");
}

/** Constant-time comparison: hashing first makes the lengths equal. */
async function sameText(a: string, b: string): Promise<boolean> {
  const hash = (s: string) => crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  const [x, y] = await Promise.all([hash(a), hash(b)]);
  return crypto.subtle.timingSafeEqual(x, y);
}

async function roleOf(req: Request, env: Env): Promise<"admin" | "viewer" | null> {
  let given = "";
  try {
    // percent-encoded by the site, as headers can't carry every character
    given = decodeURIComponent((req.headers.get("Authorization") ?? "").replace(/^Bearer /, ""));
  } catch {
    // not one of ours
  }
  const [admin, viewer] = await Promise.all([sameText(given, env.ADMIN_PASSWORD), sameText(given, env.VIEWER_PASSWORD)]);
  return admin ? "admin" : viewer ? "viewer" : null;
}

const ipOf = (req: Request) => req.headers.get("CF-Connecting-IP") ?? "";

async function route(req: Request, env: Env, ctx: ExecutionContext): Promise<{ status: number; body: object }> {
  const limits = ctx.exports.Limits.getByName("all");
  const path = new URL(req.url).pathname;

  const answer = async (ticket: Ticket, ask: Ask): Promise<Answer | { refused: Refusal }> => {
    if ("refused" in ticket) return ticket;
    const shared = env.GAME.getByName("game") as unknown as SharedAllowance;
    const out = await askModel((model, input) => env.AI.run(model as keyof AiModels, input as never), shared, ask);
    if ("failed" in out) await limits.giveBack(ticket.day, ticket.who);
    return out;
  };
  const refusal = (out: { failed: "spent" | "error" } | { refused: Refusal }) =>
    "refused" in out
      ? { status: 429, body: { error: REFUSED[out.refused], limit: out.refused } }
      : { status: out.failed === "spent" ? 429 : 502, body: { error: FAILED[out.failed] } };

  if (req.method === "POST" && path === "/chat") {
    const body = await readJson(req);
    const session = typeof body.session === "string" ? body.session : "";
    if (!/^[\w-]{16,64}$/.test(session)) throw new BadRequest("Invalid request.");
    const messages = readMessages(body.messages, SIZES.chatChars, LIMITS.perSession * 2);
    const ticket = await limits.takeChat(session, ipOf(req));
    const out = await answer(ticket, {
      messages: [{ role: "system", content: chatPrompt }, ...messages],
      max_tokens: SIZES.chatReplyTokens,
      temperature: 0.3,
    });
    if (!("text" in out)) return refusal(out);
    return { status: 200, body: { reply: out.text, left: "left" in ticket ? ticket.left : 0 } };
  }

  if (path === "/arsenal" || path.startsWith("/arsenal/")) {
    if (!env.ADMIN_PASSWORD || !env.VIEWER_PASSWORD) {
      return { status: 403, body: { error: "The arsenal is closed: its passwords aren't set on the server." } };
    }
    const ip = ipOf(req);
    const attempt = await limits.tryPassword(ip);
    if ("refused" in attempt) return { status: 429, body: { error: "Too many wrong passwords. Try again tomorrow." } };
    const role = await roleOf(req, env);
    if (!role) return { status: 401, body: { error: "Wrong password." } };
    await limits.giveBack(attempt.day, attempt.who);
    const isAdmin = role === "admin";
    const arsenal = ctx.exports.Arsenal.getByName("ege");

    switch (`${req.method} ${path}`) {
      case "GET /arsenal":
        return { status: 200, body: { role, parts: await arsenal.list() } };

      case "POST /arsenal/parts": {
        if (!isAdmin) return { status: 403, body: { error: "The viewer password can't make changes." } };
        const problem = await arsenal.change(await readJson(req));
        if (problem) throw new BadRequest(problem);
        return { status: 200, body: { ok: true } };
      }

      case "POST /arsenal/ask": {
        const { messages: raw } = await readJson(req);
        const messages = readMessages(raw, isAdmin ? SIZES.arsenalChars : SIZES.chatChars, 7);
        const parts = await arsenal.list();
        const inventory = inventoryText(parts);
        const system = isAdmin ? arsenalPrompt(inventory) : viewerPrompt(inventory);
        const out = await answer(await limits.takeArsenal(isAdmin, ip), {
          messages: [{ role: "system", content: system }, ...messages],
          max_tokens: isAdmin ? SIZES.arsenalReplyTokens : SIZES.chatReplyTokens,
          temperature: 0.2,
          ...(isAdmin && { response_format: arsenalFormat }),
        });
        if (!("text" in out)) return refusal(out);
        if (!isAdmin) return { status: 200, body: { reply: out.text, changes: [] } };
        if (out.cut) {
          return { status: 502, body: { error: "That was too much for one answer. Ask for fewer parts at a time." } };
        }
        try {
          const { task, reply, groups, changes } = JSON.parse(out.text) as Record<string, unknown>;
          const wanted = [...sortChanges(task, groups), ...allowedChanges(task, changes)];
          return { status: 200, body: { reply: String(reply ?? ""), changes: withIds(wanted, parts) } };
        } catch {
          return { status: 502, body: { error: FAILED.error } };
        }
      }
    }
  }

  return { status: 404, body: { error: "Not found." } };
}

export default {
  async fetch(req, env, ctx) {
    const origin = req.headers.get("Origin") ?? "";
    if (!isAllowed(origin)) return Response.json({ error: "Not allowed." }, { status: 403 });
    const headers = {
      "Access-Control-Allow-Origin": origin,
      "Access-Control-Allow-Headers": "Authorization, Content-Type",
      "Access-Control-Allow-Methods": "GET, POST",
      "Access-Control-Max-Age": "86400",
      "Cache-Control": "no-store",
      Vary: "Origin",
    };
    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers });
    try {
      const { status, body } = await route(req, env, ctx);
      return Response.json(body, { status, headers });
    } catch (err) {
      if (err instanceof BadRequest) return Response.json({ error: err.message }, { status: 400, headers });
      console.error(JSON.stringify({ message: "request failed", error: String(err) }));
      return Response.json({ error: FAILED.error }, { status: 500, headers });
    }
  },
} satisfies ExportedHandler<Env>;
