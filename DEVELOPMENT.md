# Development

## Repository status
- This checkout is the static export currently published by GitHub Pages.
- The Astro rebuild is maintained separately in `Noriade/noriade-next`.
- No Gemfile, Jekyll source tree, or local Jekyll build is present here.

## Tests
- Tests: `npm test` (Node.js built-in runner, no Jest flags).
- Use a Node.js release satisfying `package.json` engines; verified with 22.23.1.
- Regenerate the served bundle after source edits: `npm run build:bootstrap`.

## Notes
- The tests exercise contact forms and both Bootstrap bundles with the actual delivered jQuery 1.11.0. No external resources are fetched.
- Public HTML, assets, sitemap, robots and llms files are already in the checkout.
- Preserve root-relative public URLs and update `REDIRECTS.md` before changing them.

## Security maintenance
- Bootstrap 3.2.0 is a legacy vendored dependency, not an upstream-supported release. This focused local patch retains all plugins and the existing CSS contract instead of migrating the site to Bootstrap 5.
- Selector strings from DOM attributes and plugin options are resolved with `.find()`, never the HTML constructor. Invalid CSS selectors may throw; no markup is created. Element/window options remain supported.
- Tooltip and popover titles/content are now always text, including with `html: true`. Current exported pages and site scripts do not initialize these plugins; rich-content opt-in is intentionally unavailable. Trusted custom templates are unchanged and must never contain untrusted input.
- The minified file is what the exported pages serve. Tests verify its exact regeneration and exercise both bundles. No library was removed from the website.
- The five former Jest contact cases are preserved under `node:test`. This replaces the development runner, not its checks: the current Jest dependency chain still requires a vulnerable minimatch major. The native runner removes that chain (including cross-spawn), avoiding an incompatible override. jsdom is upgraded to use patched parse5; Terser pins reproducible asset generation. The unused npm jQuery test copy is replaced by the actual vendored script.
- There are no repository-owned workflow files to migrate. GitHub manages the Pages, Dependabot and CodeQL workflows externally. Local tests and npm audit do not establish CodeQL acceptance: require analysis of the exact published head before declaring the alerts resolved.
