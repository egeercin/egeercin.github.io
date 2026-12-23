import { MODEL } from "./config.ts";

/** Neurons per token for Gemma 4 26B. */
const IN = 9_091 / 1e6;
const OUT = 27_273 / 1e6;

export interface Ask {
  messages: { role: string; content: string }[];
  max_tokens: number;
  temperature: number;
  response_format?: object;
}

/** The most this call could cost. Counts 3 characters a token, which is more tokens than English needs. */
export const worstCase = (ask: Ask) =>
  (ask.messages.reduce((n, m) => n + m.content.length, 0) / 3 + 200) * IN + ask.max_tokens * OUT;

/** Skuleion's side of the shared allowance (server/worker.ts in that repo). */
export interface SharedAllowance {
  reserveModel(neurons: number): Promise<string | null>;
  settleModel(day: string, reserved: number, actual: number): Promise<void>;
}

export type Answer = { text: string; cut: boolean } | { failed: "spent" | "error" };

interface Reply {
  choices?: { message?: { content?: string | null }; finish_reason?: string }[];
  usage?: { neurons?: number };
}

/** One model call, paid for from the shared allowance. Never calls the model without permission from the count. */
export async function askModel(
  run: (model: string, input: Record<string, unknown>) => Promise<unknown>,
  shared: SharedAllowance,
  ask: Ask,
  timeoutMs = 60_000,
): Promise<Answer> {
  const most = worstCase(ask);
  let day: string | null;
  try {
    day = await shared.reserveModel(most);
  } catch (err) {
    console.error(JSON.stringify({ message: "shared allowance unreachable", error: String(err) }));
    return { failed: "error" };
  }
  if (!day) return { failed: "spent" };

  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const reply = (await Promise.race([
      run(MODEL, { ...ask, chat_template_kwargs: { enable_thinking: false } }),
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error(`no reply in ${timeoutMs} ms`)), timeoutMs);
      }),
    ])) as Reply;
    const used = reply.usage?.neurons;
    if (used !== undefined) {
      await shared.settleModel(day, most, used).catch((err: unknown) => {
        // the reservation stands, so the count errs on the safe side
        console.warn(JSON.stringify({ message: "couldn't settle", error: String(err) }));
      });
    }
    console.log(JSON.stringify({ message: "answered", neurons: used, reserved: Math.round(most) }));
    const choice = reply.choices?.[0];
    const text = choice?.message?.content?.trim();
    return text ? { text, cut: choice?.finish_reason === "length" } : { failed: "error" };
  } catch (err) {
    const error = String(err);
    console.error(JSON.stringify({ message: "model call failed", error }));
    // Workers AI error 3036: the account's free allowance for the day is spent
    return { failed: /\b3036\b|daily free allocation/i.test(error) ? "spent" : "error" };
  } finally {
    clearTimeout(timer);
  }
}
