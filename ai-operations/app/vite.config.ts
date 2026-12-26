// @lovable.dev/vite-tanstack-config already includes the following — do NOT add them manually
// or the app will break with duplicate plugins:
//   - tanstackStart, viteReact, tailwindcss, tsConfigPaths, cloudflare (build-only),
//     componentTagger (dev-only), VITE_* env injection, @ path alias, React/TanStack dedupe,
//     error logger plugins, and sandbox detection (port/host/strictPort).
// You can pass additional config via defineConfig({ vite: { ... } }) if needed.
import { defineConfig } from "@lovable.dev/vite-tanstack-config";

// The config wrapper only runs the Nitro deploy plugin when it detects a Lovable
// sandbox. Anywhere else the build emits a bare Vite SSR output (dist/client
// assets plus dist/server/server.js) with no serverless entry and no index.html,
// so a host like Vercel has nothing to serve and every route 404s.
//
// On Vercel, force Nitro on with the vercel preset so the build produces a
// Build Output API v3 directory instead. The wrapper hard-codes dist/* output
// paths on top of whatever the preset picks, so the .vercel/output layout has
// to be restated here.
//
// VERCEL=1 is set automatically in Vercel builds; DEPLOY_TARGET=vercel is an
// explicit escape hatch for building the same artifact locally. Outside those,
// nothing changes and the Lovable/Cloudflare deploy path is untouched.
const isVercel = !!process.env.VERCEL || process.env.DEPLOY_TARGET === "vercel";

const vercelConfig = {
  nitro: {
    preset: "vercel",
    output: {
      dir: ".vercel/output",
      publicDir: ".vercel/output/static",
      // Must stay __server.func: the preset writes a route to "/__server" in
      // config.json, and Vercel resolves that to functions/__server.func.
      serverDir: ".vercel/output/functions/__server.func",
    },
  },
} as const;

export default defineConfig(isVercel ? vercelConfig : {});
