export const MODEL = "@cf/google/gemma-4-26b-a4b-it";

/** The site's own addresses. The github.io one forwards to the first. */
const SITE = ["https://egeercin.space", "https://www.egeercin.space", "https://egeercin.github.io"];

/** Pages allowed to call this Worker: the site, and local copies of it. */
export const isAllowed = (origin: string) =>
  SITE.includes(origin) || /^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(origin);

export const LIMITS = {
  /** Public chat messages per browser session. */
  perSession: 5,
  /** A new session is easy to start, so each network also has a daily cap. Arsenal viewers have it too. Loose: campus Wi-Fi shares addresses. */
  perNetworkPerDay: 25,
  /** Every question, on the site and in the arsenal. Resets at 00:00 UTC. */
  perDay: 175,
  /** Per network. */
  wrongPasswordsPerDay: 20,
} as const;

export const SIZES = {
  bodyBytes: 1024 * 1024,
  /** Per message typed on the site. */
  chatChars: 500,
  chatReplyTokens: 350,
  /** Long enough for a pasted order list. */
  arsenalChars: 4_000,
  arsenalReplyTokens: 4_000,
  /** The inventory as text: roughly 1,000 parts. */
  inventoryChars: 80_000,
} as const;
