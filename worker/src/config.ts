export const MODEL = "@cf/google/gemma-4-26b-a4b-it";

/** Pages allowed to call this Worker. localhost is for trying the site before it is published. */
export const ORIGINS = ["https://egeercin.github.io", "http://localhost:3000", "http://127.0.0.1:3000"];

export const LIMITS = {
  /** Public chat messages per browser session. */
  perSession: 5,
  /** A new session is easy to start, so each network also has a daily cap. Loose: campus Wi-Fi shares addresses. */
  perNetworkPerDay: 25,
  /** Public chat and arsenal assistant together. Resets at 00:00 UTC. */
  perDay: 175,
  wrongCodesPerDay: 20,
} as const;

export const SIZES = {
  bodyBytes: 256 * 1024,
  /** Per message typed on the site. */
  chatChars: 500,
  chatReplyTokens: 350,
  /** Long enough for a pasted order list. */
  arsenalChars: 4_000,
  arsenalReplyTokens: 4_000,
  /** The inventory as text: roughly 1,000 parts. */
  inventoryChars: 80_000,
} as const;
