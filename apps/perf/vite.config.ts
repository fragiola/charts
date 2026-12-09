import { defineConfig } from "vite";
import { PORTS } from "../../scripts/ports.ts";

export default defineConfig(({ mode }) => ({
    appType: "spa",
    // the port of the dev server and of the preview the harness opens (scripts/ports.ts)
    server: { port: PORTS.perf, strictPort: true },
    preview: { port: PORTS.perf, strictPort: true },
    // `vite build --mode profile`: a production build with its names kept, for the profile
    // (`pnpm perf:profile`)
    build: { minify: mode !== "profile" },
}));
