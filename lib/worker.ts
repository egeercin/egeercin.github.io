/** Requests to the site's Worker (worker/), which does everything a static site can't. */
const URL = process.env.NEXT_PUBLIC_AI_URL ?? "https://egeercin-ai.skulegames.workers.dev";

export class WorkerError extends Error {
  /** Set when a message limit was reached, so asking again won't help. */
  limit?: string;
}

/** GET, or POST when there is a body. Errors carry a message fit to show. */
export async function call<T>(path: string, options: { body?: unknown; password?: string } = {}): Promise<T> {
  const { body, password } = options;
  let res: Response;
  try {
    res = await fetch(URL + path, {
      method: body === undefined ? "GET" : "POST",
      headers: {
        ...(body !== undefined && { "Content-Type": "application/json" }),
        // encoded, as headers can't carry every character
        ...(password !== undefined && { Authorization: `Bearer ${encodeURIComponent(password)}` }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new WorkerError("Couldn't reach the server. Check your connection and try again.");
  }
  const data = await res.json().catch(() => null);
  if (res.ok && data) return data;
  const error = new WorkerError(data?.error ?? "Something went wrong. Try again in a moment.");
  error.limit = data?.limit;
  throw error;
}
