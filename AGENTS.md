# Agent guide

React widget package `whatsapp-chat-widget-react`. For using the widget, read `llms.txt` and `props.schema.json`.

## Working on this repo

- `npm ci`, then `npm run lint`, `npm test` (build, Node tests on `dist/message.js`, then Vitest component and axe tests in `test/*.test.tsx`) and `npm run size`.
- `npm run dev` starts the Vite demo in `demo/`.
- Source is in `src/`: `WhatsAppChat.tsx` (component and props), `message.ts` (phone validation and WhatsApp URL), `hours.ts` (business hours), `pageContext.ts` (page and UTM footer), `hooks.ts`, `labels.ts`, `styles.css` (single source of CSS).
- Generated, do not edit: `src/styles.generated.ts` (from `styles.css`, gitignored) and `props.schema.json` (from the `WhatsAppChatProps` interface; regenerate with `npm run build`, commit the result).
- When you add or change a prop: update its TSDoc (with `@default`/`@example`), `README.md`, `llms.txt`, `CHANGELOG.md`, and add a test.
- CSS rules must stay scoped under `.wcr-widget` and class names prefixed `wcr-`.

## Releasing

Bump `version` in `package.json` and push to `main`. If that version is not on npm yet, the `Publish to npm` workflow tests, publishes with npm trusted publishing (OIDC, no token), then tags it and creates the GitHub Release. To publish a version already on `main`, run the workflow manually (`gh workflow run publish.yml`). Keep commits free of AI attribution trailers.
