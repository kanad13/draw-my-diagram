# Website Scope Guard (`050-site/`)

## Rules

- Keep website assets and copy out of `dist/index.html`. Only `npm run build:site` reads this directory.
- Write living present-tense English with zero changelogs or status banners.
- In Markdown guides under `010-guides/`, use full `https://presentmydiagrams.com/...` URLs for internal site routes. The site build converts them to root-relative paths in rendered HTML so `npm run check:structure` passes without false broken-link errors.
- Keep guide pages free of runtime JavaScript; the build enforces `script-src 'none'`.
- Match every claim on the site to the current viewer, schema, and scripts.
