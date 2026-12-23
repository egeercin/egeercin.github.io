import { bindings, defineConfig, exports } from "cf/config";
import * as entrypoint from "./src/index.ts" with { type: "cf-worker" };

export default defineConfig({
  worker: {
    name: "egeercin-ai",
    entrypoint,
    compatibilityDate: "2026-12-22",
    observability: { enabled: true, traces: { enabled: true } },
    env: {
      // The hosted model has no local stand-in, so development calls the real one.
      AI: bindings.ai({ dev: { remote: true } }),
      // The two ways into the arsenal. The viewer can search and ask, never edit.
      ADMIN_PASSWORD: bindings.secret(),
      VIEWER_PASSWORD: bindings.secret(),
      // Skuleion keeps the count of the free allowance both sites share.
      GAME: bindings.durableObject({ worker: "skuleion", exportName: "GameServer" }),
    },
    exports: {
      Limits: exports.durableObject({ storage: "sqlite" }),
      Arsenal: exports.durableObject({ storage: "sqlite" }),
    },
  },
});
