# Guides Scope Guard (`050-site/010-guides/`)

## Rules

- Every guide starts with YAML frontmatter containing `slug`, `title`, `description`, `h1`, `lead`, and `order`. A main page adds `nav`, its label in the header.
- Keep `slug` lowercase kebab-case matching the output route `/<slug>/`.
- Write for a reader who is not a programmer. Use everyday words, and leave out how the software is built.
- Leave the demo link to the page template, which adds it once.
- Use full `https://presentmydiagrams.com/...` links for site routes and `https://github.com/kanad13/present-my-diagrams` for repository links.
- Avoid `ADR-` IDs or internal repo governance jargon in public-facing prose.
