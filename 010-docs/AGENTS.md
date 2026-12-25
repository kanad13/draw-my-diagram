# Documentation and Governance Instructions (`010-docs/`)

Extends [../AGENTS.md](../AGENTS.md) for files inside `010-docs/`.

## Scope Guard

- Keep only the user guide, the tool comparison, their screenshots, the plan, and the decisions here. Diagram files belong in [../030-diagrams/README.md](../030-diagrams/README.md), and test descriptions in [../090-tests/README.md](../090-tests/README.md).

## Local Rules

- **User documents:** Keep [030-user-guide.md](030-user-guide.md), [040-tool-comparison.md](040-tool-comparison.md), and the root [README.md](../README.md) free of decision IDs (`ADR-*`) and internal names. Write "card", "line", "port", and "detail drawer". Use the exact label of each button, in bold. `npm run check:navigation` compares the bold names and the shortcut table in sections 4 to 6 of the guide with the viewer.
- **Bullets in user documents:** Use two levels: a bold line that names the topic, and plain child bullets with one thought each. A list of links stays flat.
- **[010-plan.md](010-plan.md):** Record only `Goal`, `Acceptance`, `Next action`, and `Blockers`. `Acceptance` lists observable checks. `Next action` runs with zero prior context.
- **[020-decisions.md](020-decisions.md):** Keep fixed facts under `Project Context` and active rules in architectural decision records, numbered `ADR-010`, `ADR-020`, and so on.
- **Decision records:** Use exactly three subsections: `Selected approach`, `Rejected approaches`, and `Revisit when`. Every record is active, so write no status line. Edit a record in place, and remove it when it no longer applies.
- **Comparisons:** Check a claim about another tool against its official documentation before you write or change it.
- **Articulation:** Write the guide and the comparison for readers who do not program. Write the plan and the decisions for maintainers and agents without context.
