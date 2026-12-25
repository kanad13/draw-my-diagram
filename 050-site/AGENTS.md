# Website Scope Guard (`050-site/`)

## Rules

- Follow the [content plan](../010-docs/050-website-content.md) for what goes on which page.
- Keep website assets and copy out of `dist/index.html`. Only `npm run build:site` reads this directory.
- Write living present-tense English with zero changelogs or status banners.
- In Markdown guides under `010-guides/`, use full `https://presentmydiagrams.com/...` URLs for internal site routes. The site build converts them to root-relative paths in rendered HTML so `npm run check:structure` passes without false broken-link errors.
- Keep pages free of runtime JavaScript; the build enforces `script-src 'none'`.
- Create every link with `link()` in the build script, so it opens in a new tab without a referrer.
- Link to each destination once per page.
- Write the privacy and legal notices about the website and its operator. The [license](../LICENSE) covers the software.
- Match every claim on the site to the current viewer, schema, and scripts.
