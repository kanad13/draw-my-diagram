# Website Source (`050-site/`)

## Purpose

Holds the source content and static assets for [presentmydiagrams.com](https://presentmydiagrams.com). [090-build-site.mjs](../040-scripts/090-build-site.mjs) compiles this directory together with `dist/index.html` into gitignored `dist-site/`.

## Start Here

Run `npm run build:site` from the repository root to build the website and copy the offline viewer into `dist-site/demo/index.html`. Run `npm run check:site` to validate the output.

To review the site before publishing, run `npm run build:site`, then `npm run preview:site`, and open the address that it prints.

## Contents

- [AGENTS.md](AGENTS.md): Scope guard and rules for website content and assets.
- [010-guides/README.md](010-guides/README.md): Static SEO guide pages compiled to `/<slug>/index.html`.
- [020-assets/README.md](020-assets/README.md): Stylesheet, favicons, and social preview image.

## Navigation

- Parent: [../README.md](../README.md)
- Build script: [../040-scripts/090-build-site.mjs](../040-scripts/090-build-site.mjs)
- Site check: [../090-tests/100-site-check.mjs](../090-tests/100-site-check.mjs)
