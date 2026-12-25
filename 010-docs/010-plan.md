# Active Plan

Goal: Confirm the zoom gestures on real devices, and create new diagrams, decks, reveals, and linked diagrams on request.
Acceptance:

- The steps in [Zoom to an area](030-user-guide.md#5-explore-and-inspect-diagrams) work on Windows, in Firefox, and on a trackpad. The browser menu stays closed after a box that ends over the top bar.
- Every new or changed diagram completes the [authoring workflow](../030-diagrams/AGENTS.md#deterministic-authoring-workflow), including its picture review, and `npm run verify` exits 0.

Next action: Run `npm run build`, open `dist/index.html` in Firefox and on Windows, and follow the steps in [Zoom to an area](030-user-guide.md#5-explore-and-inspect-diagrams). Take a diagram request to [Choose the Outcome](../030-diagrams/AGENTS.md#choose-the-outcome).
Blockers: The automated checks run in Chromium only, so this step needs a person with those devices.
