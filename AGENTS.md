# Agent guide

React widget package `whatsapp-chat-widget-react`. For using the widget, read `llms.txt` and `props.schema.json`.

## Working on this repo

- `npm ci`, then `npm test` (runs the build, Node tests on `dist/message.js`, then Vitest component tests in `test/*.test.tsx`).
- `npm run dev` starts the Vite demo in `demo/`.
- Source is in `src/`: `WhatsAppChat.tsx` (component and props), `message.ts` (phone validation and WhatsApp URL), `styles.css` (single source of CSS).
- Generated, do not edit: `src/styles.generated.ts` (from `styles.css`, gitignored) and `props.schema.json` (from the `WhatsAppChatProps` interface; regenerate with `npm run build`, commit the result).
- When you add or change a prop: update its TSDoc (with `@default`/`@example`), `README.md`, `llms.txt`, `CHANGELOG.md`, and add a test.
- CSS rules must stay scoped under `.wcr-widget` and class names prefixed `wcr-`.

## Releasing

Bump `version` in `package.json`, push to `main`, then create a GitHub release (`gh release create vX.Y.Z --generate-notes`). The `Publish to npm` workflow publishes with npm trusted publishing (OIDC); no token is needed. Keep commits free of AI attribution trailers.
