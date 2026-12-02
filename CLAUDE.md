@AGENTS.md

## Claude Code notes

- Read `AGENTS.md` first. Its engineering principles (KISS, YAGNI, SOLID, zero dependencies) are binding, not suggestions.
- Before adding code, look for an existing helper in `src/core/` and reuse it. Before adding a prop, check that it passes the YAGNI test.
- Verify before claiming done: run `npm run lint`, `npm test`, `npm run size` and, for UI changes, look at a real screenshot.
- Open a pull request from a branch. Do not push to `main`, and do not publish, tag or release without the maintainer's go-ahead.
- Whenever you add, change or remove a feature, update `FEATURES.md` and add a line under `Unreleased` in `CHANGELOG.md` in the same PR. This is part of done, not a follow-up.
- Commits and PR text carry no AI attribution lines.
