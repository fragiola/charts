// From Pivot Table (fragiola/pivot-table, examples/angular/playwright.config.ts), same author and licence (itself from
// Query Builder's and Calendar's).
import { examplesE2eConfig } from "examples-shared/e2e/config";

// The shared suite (examples/shared/e2e) against this app's embed: a production build under
// /charts/embed/angular/, served with a host page that embeds it in an iframe. The build uses the
// packages' `dist`: build them first (`pnpm build` at the root does).
export default examplesE2eConfig("angular");
