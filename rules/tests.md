# Test rules

Use the **detected test stack** (`testing:` in `project-detection.md`) and the commands in the
Validation commands block. Do not add a new test runner to a repo that already has one.

- Test file location: follow the repo. No precedent → put `*.test.ts` **next to** the file
  under test.
- Highest priority: **pure functions** in `utils/`/`lib/` (response mapping, sort/merge, policy
  checks) — high ROI because they do not depend on the UI framework or the DOM.
- New branching logic → write the test at the same time, not later.
- E2E (Playwright/Cypress if detected): locate by role/label, never brittle CSS selectors.
- Fixing a bug in code that already has a test file → add a case that reproduces it.
- No test stack in the repo at all → say so explicitly in your report; do not install a new
  library unless the task asks for it.
