# DrawMyDiagram: Repository Instructions

## Where Things Live

| Path                                                   | Role                                                                |
| :----------------------------------------------------- | :------------------------------------------------------------------ |
| [README.md](README.md)                                 | Project overview, scope boundaries, map, and setup/run entrypoints. |
| [010-docs/010-plan.md](010-docs/010-plan.md)           | Active milestone, observable acceptance checks, and next action.    |
| [010-docs/020-decisions.md](010-docs/020-decisions.md) | Project baseline context and active architectural decisions.        |
| [030-diagrams/AGENTS.md](030-diagrams/AGENTS.md)       | Closed authoring rules for creating and editing diagrams.           |
| [090-tests/README.md](090-tests/README.md)             | Verification suite, workflow map, and completion checks.            |

## Instruction Hierarchy

- This root `AGENTS.md` defines repository-wide agreements only.
- **Every directory and subdirectory** carries its own `README.md` (index) and `AGENTS.md` (local scope guard and rules).
- Before editing inside any directory, read this root file **plus** every `AGENTS.md` along the path to the target file. Local `AGENTS.md` files refine—and never duplicate—parent rules.

## Drawing Requests

When a user asks for a diagram, slides, or a presentation, start with [Choose the Outcome](030-diagrams/AGENTS.md#choose-the-outcome). It maps everyday words to a diagram, a deck, a step-by-step reveal, or linked diagrams.

## Working Agreements

- **Start of turn:** Read [010-docs/010-plan.md](010-docs/010-plan.md), [010-docs/020-decisions.md](010-docs/020-decisions.md) (checking every `Revisit when` trigger against current state), recent `git log`, and every `AGENTS.md` along the target path. Fix stale state before adding new content.
- **Stay in this repository:** Read files outside this folder only when the user names them. When a request lacks facts, ask the user or mark the detail "to confirm".
- **Numbering and layout:** Number all directories, subdirectories, and curated Markdown files in increments of ten (`010-`, `020-`, `030-`) using lowercase kebab-case. Leave only `README.md`, `AGENTS.md`, root config/manifests, and tool-owned dot-directories unnumbered. Keep root free of stray domain Markdown files.
- **Living present-tense prose (zero changelogs):** Write all docs, plans, and decisions in active present tense describing the current state only. Never write past-tense origin stories, manual `Last verified:` headers, or superseded-decision logs inside living files—Git history holds change rationale and verification dates.
- **One home per fact:** Store each boundary, rule, contract, or specification in one canonical file and link to it with portable relative Markdown links.
- **Consequential choices:** Record or update enduring scope, architectural, or policy decisions in [010-docs/020-decisions.md](010-docs/020-decisions.md) before implementing dependent changes.
- **After an increment:** Keep [010-docs/010-plan.md](010-docs/010-plan.md) strictly forward-looking, update affected `README.md` indexes, and pass every check in [090-tests/README.md](090-tests/README.md).
- **End of turn:** Leave `Next action` in [010-docs/010-plan.md](010-docs/010-plan.md) concrete and runnable with zero prior context, then commit verified changes locally unless the active request explicitly defers commits or forbids pushing.

## Writing & Articulation Standard

- Write plain, direct engineering English (~Gunning Fog 10 cadence as an informal diagnostic): put one main idea in each active, present-tense, right-branching sentence (imperative verbs for instructions), keep causal links explicit, vary length for rhythm (most sentences under 25 words), and split multi-clause tangles instead of dropping qualifiers.
- Break noun stacks longer than three consecutive words ("rotation policy for API keys", not "API key rotation configuration policy") and replace nominalizations with active verbs ("verify the key", not "perform verification of the key").
- Choose concrete verbs and measurable claims over corporate or AI filler: write `use` rather than `utilize`, `to` rather than `in order to`, and state the exact guarantee instead of vague praise (`robust`, `seamless`). Keep any word carrying an exact technical meaning in its field.
- Use American English spelling (`organization`, `behavior`, `labeled`, `canceled`, `minimize`) unless quoting a verbatim legal or external source.
- Define unfamiliar acronyms at first use and keep technical terms exact.

## Verification

Run the canonical suite in [090-tests/README.md](090-tests/README.md) before completing any change:

```bash
npm run verify
```
