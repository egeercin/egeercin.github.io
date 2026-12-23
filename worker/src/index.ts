/**
 * The site's AI: a public chat about Ege's work, and the private assistant
 * for /arsenal. The site itself is static, so the model is called from here.
 *
 *   POST /chat     { session, messages }          → { reply, left }
 *   GET  /arsenal                                 → { ok }  (is the code right?)
 *   POST /arsenal  { messages, parts }            → { reply, changes }
 *
 * Errors are { error }, worded to be shown as they are. Nothing said here is
 * stored or logged. See README.md for the limits.
 */
import { LIMITS, ORIGINS, SIZES } from "./config.ts";
import type { Refusal } from "./counts.ts";
import type { Ticket } from "./limits.ts";
import { askModel, type Answer, type Ask, type SharedAllowance } from "./model.ts";
import { BadRequest, allowedChanges, arsenalFormat, arsenalPrompt, chatPrompt, inventoryText, readMessages, sortChanges } from "./prompts.ts";

export { Limits } from "./limits.ts";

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

  if (path === "/arsenal" && (req.method === "GET" || req.method === "POST")) {
    if (!env.ARSENAL_CODE) return { status: 403, body: { error: "The assistant is closed: no access code is set on the server." } };
    const attempt = await limits.tryCode(ipOf(req));
    if ("refused" in attempt) return { status: 429, body: { error: "Too many wrong codes. Try again tomorrow." } };
    const given = (req.headers.get("Authorization") ?? "").replace(/^Bearer /, "");
    if (!(await sameText(given, env.ARSENAL_CODE))) return { status: 401, body: { error: "Wrong access code." } };
    await limits.giveBack(attempt.day, attempt.who);
    if (req.method === "GET") return { status: 200, body: { ok: true } };

    const body = await readJson(req);
    const messages = readMessages(body.messages, SIZES.arsenalChars, 7);
    const system = arsenalPrompt(inventoryText(body.parts));
    const out = await answer(await limits.takeArsenal(), {
      messages: [{ role: "system", content: system }, ...messages],
      max_tokens: SIZES.arsenalReplyTokens,
      temperature: 0.2,
      response_format: arsenalFormat,
    });
    if (!("text" in out)) return refusal(out);
    const tooLong = { status: 502, body: { error: "That was too much for one answer. Ask for fewer parts at a time." } };
    if (out.cut) return tooLong;
    try {
      const { task, reply, groups, changes } = JSON.parse(out.text) as Record<string, unknown>;
      return { status: 200, body: { reply: String(reply ?? ""), changes: [...sortChanges(task, groups), ...allowedChanges(task, changes)] } };
    } catch {
      return { status: 502, body: { error: FAILED.error } };
    }
  }

  return { status: 404, body: { error: "Not found." } };
}

export default {
  async fetch(req, env, ctx) {
    const origin = req.headers.get("Origin") ?? "";
    if (!ORIGINS.includes(origin)) return Response.json({ error: "Not allowed." }, { status: 403 });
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
