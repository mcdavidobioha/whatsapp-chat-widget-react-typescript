# Agent guide

React widget package `whatsapp-chat-widget-react`, plus a dependency-free script-tag build. To use the widget, read `llms.txt` and `props.schema.json`. This is an open-source library that other people ship to production, so changes are held to a high bar: small, tested, documented and easy to review.

## Engineering principles

Follow these on every change. If a change breaks one, say why in the PR.

- **KISS.** Choose the simplest design that works. Prefer plain functions and data over classes, registries or clever abstractions. If a reviewer needs a diagram to follow it, simplify it.
- **YAGNI.** Build what the task needs now. No speculative options, extension points, config flags or "we might need this later" code. Every new prop is public API we must support, document and test forever, so add one only for a real use case.
- **DRY, but not too early.** Extract after the third real repetition, not the second. The wrong abstraction costs more than a little duplication. Shared logic lives in `src/core/` so the React and script builds cannot drift.
- **SOLID, applied to this codebase.**
  - Single responsibility: one reason to change per file. Keep UI in components, rules (hours, phone validation, URL building) in `src/core/`, I/O in `src/adapters/`.
  - Open/closed: extend behaviour through props and adapter interfaces (`WhatsAppTransportAdapter`, `WhatsAppAIConfig`), not by editing the widget for each integration.
  - Liskov: anything that implements an adapter interface must be swappable without the widget caring which one it is.
  - Interface segregation: keep interfaces small and optional (`ai.polishMessage` and `ai.routeAndTriage` are independent). Do not force callers to implement what they do not use.
  - Dependency inversion: the widget depends on interfaces, never on a vendor. No vendor SDKs in the core.
- **Zero runtime dependencies.** Do not add one. If you think you need one, write the 20 lines instead, or open an issue first.
- **Small and shaped for review.** One concern per PR. Prefer under about 400 changed lines. Do not mix refactors with behaviour changes.
- **No dead code, no commented-out code, no unused exports.** Delete instead of deprecating until the library is 1.0.
- **Comments explain why, not what.** Names should carry the what. Public API gets TSDoc with `@default` and `@example`.
- **Fail open.** Optional extras (AI, webhooks, analytics hooks) must never block a visitor from reaching WhatsApp. Catch, degrade, move on.
- **Privacy by default.** Never send phone numbers to AI endpoints, never put secrets in client code, never log visitor input.
- **Accessibility is a requirement, not a polish step.** Keyboard operable, correct roles and names, visible focus, 4.5:1 contrast, respects reduced motion. axe tests must pass.
- **Backward compatible.** Do not change or remove existing props, defaults or exports without a deprecation path and a CHANGELOG entry. Old tests must keep passing unmodified.

## Layout

- `src/WhatsAppChat.tsx`: the component and its props. `src/LiveChat.tsx`: the live thread view. `src/provider.tsx` and `src/context.ts`: `WhatsAppWidgetProvider` and `useWhatsAppWidget()`.
- `src/core/`: framework-free logic shared by both builds (`types.ts`, `utils.ts`, `lead.ts`, `session.ts`, `styles.ts`, `icon.ts`).
- `src/adapters/`: opt-in helpers behind the `/adapters` subpath so they tree-shake (`webhook.ts`, `openai.ts`).
- `src/standalone.ts`: the vanilla script-tag build. It must stay DOM-identical to the React component; the parity test enforces it.
- `src/styles.css`: single source of CSS. Rules stay scoped under `.wcr-widget` with `wcr-` class prefixes.
- `playground/`: the GitHub Pages playground (Vite app that imports `../src`). `demo/`: the minimal dev demo. `examples/`: copy-paste starters.
- Generated, do not edit: `src/styles.generated.ts` (gitignored) and `props.schema.json` (regenerate with `npm run build` and commit the result).

## Commands

- `npm ci`, then `npm run lint`, `npm test` (build, Node tests, Vitest component and axe tests), `npm run size`.
- `npm run dev` starts the demo. `npm run playground:dev` starts the playground. `npm run playground:build` must pass.
- Bundle budgets are enforced by `size-limit`. Do not raise a budget without saying why in the PR.

## Tests

- Add a test for every behaviour change and every bug fix; write the failing test first when fixing a bug.
- Test behaviour a visitor or integrator can observe, not implementation details.
- No sleeping on real timers; use fake timers. Tests must be deterministic.

## When you add or change a prop

Update its TSDoc, `README.md`, `llms.txt`, `FEATURES.md` if it is a feature, the wiki page, `CHANGELOG.md`, the `standalone.ts` parity if it applies, and add a test.

## Git workflow

- `main` is protected. Never push to it directly. Work on a branch named `feat/...`, `fix/...`, `docs/...` or `chore/...`, open a pull request, get CI green and a review, then merge.
- Keep the history linear and readable. Commit messages are short, imperative and say why. One logical change per commit.
- Do not add AI attribution trailers (no `Co-Authored-By` for an AI, no "Generated with" lines) to commits or PR descriptions.
- Never commit secrets, `.env` files, or personal data.

## Releasing

Bump `version` in `package.json` in a PR (and update `CHANGELOG.md`). When it merges to `main`, the `Publish to npm` workflow tests, publishes with npm trusted publishing (OIDC, no token) if that version is not on npm yet, then tags it and creates the GitHub Release. The StackBlitz example updates itself afterwards. To publish a version already on `main`, run the workflow manually (`gh workflow run publish.yml`).
