import { defineConfig } from "vitest/config";

// Separate from vite.config.ts so the tests run in plain Node, without Cloudflare.
export default defineConfig({ test: { include: ["test/**/*.test.ts"] } });
