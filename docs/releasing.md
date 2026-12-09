# Releasing

**Nothing is released yet.** `@fragiola/charts` and `@fragiola/charts-react` are at `0.0.0`, and
this repository has no release workflow, on purpose: the maintainer validates the library first.

What exists today:

- Changesets is configured (`.changeset/config.json`): the packages are one `fixed` group
  (`@fragiola/*`), and every pull request that changes what a package ships carries a changeset
  (CI checks it).
- `pnpm check:package` builds, packs with pnpm, and checks the tarballs (`exports`, `publint`,
  `attw --profile esm-only`, a smoke app that installs only the tarballs).
- fragiola.com lists Charts (`../www/projects.json`, dev port 5201; fragiola/www#142), and CI's
  `Trigger www build` job dispatches `project-updated` to fragiola/www on every push to `main`
  (with the `WWW_DISPATCH_TOKEN` secret; skipped without it). The site shows `main` as it is,
  so the maintainer can evaluate the library there before anything is published.

What comes after the validation, in this order, as in every Fragiola library
(`../dockable/docs/releasing.md` is the runbook to copy):

1. the manual `0.0.0` stubs of both packages on npm, and `npm trust` for the release workflow;
2. `.github/workflows/release.yml` (the Version Packages pull request, then publishing through
   npm trusted publishing).

Packing and publishing always go through pnpm: it applies `publishConfig` (the dist-only
`exports`). Never publish with `npm publish`.
