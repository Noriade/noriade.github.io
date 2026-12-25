# AGENTS

## Purpose
This repository contains the published static export of the Noriade marketing website.

## Stack
- Static HTML, CSS and JavaScript; no Jekyll source or Gemfile in this checkout
- Node.js built-in test runner with jsdom for contact forms and Bootstrap

## Working Rules
- Prefer small, reviewable changes.
- Keep paths compatible with `baseurl`.
- Do not change an existing public URL without recording the old path and adding a redirect plan.
- Preserve bilingual content consistency when editing FR and EN pages.
- Use `npm test` to validate contact forms, exported assets and Bootstrap behavior.
- Run `npm run build:bootstrap` after editing `js/bootstrap.js`; commit both bundles.

## Important Files
- `index.html`, `en/index.html`: exported bilingual homepages
- `js/bootstrap.js`, `js/bootstrap.min.js`: reviewed source and served bundle
- `test/`: offline regression tests using the delivered jQuery
- `mail/contact_me.php`: legacy contact backend kept only for non-static deployments

## Current Priorities
- Keep content current and remove obsolete external links.
- Improve contact flow without breaking static hosting compatibility.
- Maintain lightweight project documentation in `BACKLOG.md` and `TODO.md`.
- Preserve SEO equity by tracking URL history in `REDIRECTS.md`.
