import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defaultClientConditions, defineConfig } from "vite";
import { PORTS } from "../../scripts/ports.ts";
import { withSourceCondition } from "../../scripts/source-condition.ts";

export default defineConfig(({ mode }) => ({
    plugins: [react(), tailwindcss()],
    // the packages from their sources (the source export condition), in dev and in the build: the
    // playground is never deployed, and needs no package built first
    resolve: { conditions: withSourceCondition(defaultClientConditions) },
    // every route is the app's (`/<scenario>`): the preview server falls back to index.html
    appType: "spa",
    // the port of `pnpm dev` and of the preview the suites open (scripts/ports.ts)
    server: { port: PORTS.playground, strictPort: true },
    preview: { port: PORTS.playground, strictPort: true },
    // `vite build --mode profile`: a production build with its names kept, for the profile
    // (`pnpm perf:profile`); React stays in production mode
    build: { minify: mode !== "profile" },
}));
