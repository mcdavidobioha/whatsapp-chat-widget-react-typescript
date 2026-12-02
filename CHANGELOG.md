# Changelog

All notable changes to this package. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses [Semantic Versioning](https://semver.org/) (while below 1.0, a minor version may add features and a patch only fixes bugs).

Every pull request that changes behavior, API, defaults, bundle size or the docs people rely on adds a line under **Unreleased**. When a version is released, that heading becomes the version number and date.

## Unreleased

### Added
- Interactive playground on GitHub Pages: change every option, try live chat and the simulated AI with no backend, and copy the generated React or HTML code. Includes launcher style and size controls, presets and a `?preset=` link.
- Demo GIF at the top of the README (`assets/demo.gif`, with an MP4), recorded by `scripts/record-demo.mjs` from a mock pricing page. Not part of the npm package.
- Social preview banner (`docs/social-preview.png`) and Open Graph tags for the playground.
- Weekly downloads badge in the README.
- Contributor rules in `AGENTS.md` and `CLAUDE.md` (KISS, YAGNI, SOLID, zero dependencies, accessibility, backward compatibility) and a pull request template.

### Changed
- Releases are automatic: bumping `version` on `main` publishes to npm if that version is new, then tags it and creates the GitHub Release. The StackBlitz demo installs `latest`, so it no longer needs an update workflow.
- `main` is protected: changes go through pull requests with passing CI and a review.

## 0.8.0
- Add `transport`: keep the default `"handoff"` (opens WhatsApp), or pass a `mode: "live"` adapter to chat inside the widget with a `role="log"` thread, composer, delivery status, retry, a transcript handoff to WhatsApp, and `sessionStorage` persistence keyed by the new `widgetId` prop.
- Add the `whatsapp-chat-widget-react/adapters` subpath with two tree-shakeable helpers: `createWebhookTransport({ sendUrl, pollUrl?, pollIntervalMs?, headers? })` for n8n, Make, Zapier or a WhatsApp Cloud API proxy, and `createOpenAICompatibleAI({ endpoint, model, headers?, systemPrompt?, enableRouting? })` for any `/v1/chat/completions` endpoint.
- Add `ai` (bring your own model): `polishMessage` adds a "Polish with AI" button (from 10 characters) with Undo; `routeAndTriage` can route to an agent, show an instant reply with "That solved it" / "Still need a human", or refine the message. New `onDeflection` callback.
- Add `webhookUrl` and `onBeforeHandoff`: every submission is sent without blocking the handoff (`sendBeacon`, falling back to keepalive `fetch`). Failures are ignored.
- Add `WhatsAppWidgetProvider` and `useWhatsAppWidget()` with `open`, `close`, `toggle`, `openWithDraft` and `isOpen`. The widget still works without the provider.
- Script-tag build: add `toggle()`, `openWithDraft()`, `isOpen`, `webhookUrl`, `onBeforeHandoff`, `ai`, `onDeflection` and `WhatsAppChatWidget.createOpenAICompatibleAI`. Live chat is React-only for now.
- Add `docs/ai-and-webhooks.md`: copy-paste Claude/OpenAI proxies (Next.js, Cloudflare Worker) and n8n / WhatsApp Cloud API setup.
- If an async step runs out the browser's click activation, an "Open WhatsApp" button is shown instead of a popup that would be blocked.
- Add 24 new `labels` keys. Nothing changes unless you use a new prop: the 0.7 behavior and DOM are unchanged.
- The full React widget is about 11 kB gzipped (was 7.4 kB). The adapters (0.7 kB and 1.2 kB) and the provider (0.4 kB) are separate imports that cost nothing unless used.

## 0.7.0
- Add a standalone build, `dist/standalone.global.js`, for sites without React (plain HTML, WordPress, Webflow, Shopify). Load it from unpkg or jsDelivr and start it with `data-*` attributes, or call `WhatsAppChatWidget.init(config)` with `open()`, `close()` and `destroy()`.
- The standalone build uses the same markup and stylesheet as the React component, with a test that compares the two DOM trees. It renders in a Shadow DOM by default (`shadowDom: false` opts out), and adds `deepLink` and `onSubmit`.
- Move the framework-free logic (types, business hours, page context, message and URL building, icon, styles) into `src/core/`, shared by both builds. React exports and import paths are unchanged.
- Minify the stylesheet inlined into the JS bundles. The published `styles.css` stays readable.
- Add `unpkg`, `jsdelivr` and `./standalone` package fields, and a size budget for the standalone build.

## 0.6.0
- Add `agents`: a radio-group picker; the chat opens with the selected agent's number, and the first online agent is preselected.
- Add `businessHours` (timezone-aware via `Intl.DateTimeFormat`, no date library): online/offline status, an offline notice, and `allowOfflineMessages`. Agents can have their own hours.
- Add `includePageContext`: page title, URL (no query or hash), UTM parameters and optional referrer appended to the message. `MessageDetails` gains `page`.
- Add controlled state: `isOpen` and `onOpenChange` (alongside `defaultOpen`, `onOpen`, `onClose`).
- Add `showNotificationDot`, `dir` (`ltr`, `rtl`, `auto`), and the `bottom-end` / `bottom-start` positions. Styles now use CSS logical properties.
- Add `theme="auto"` (panel follows the visitor's light/dark setting). The `dark` theme now also darkens the panel.
- Add CSS variables `--wa-primary`, `--wa-bg`, `--wa-text`, `--wa-radius`, `--wa-z-index`.
- `phoneNumber` is optional when `agents` is set. `onSend` receives the selected agent as a second argument when there is one.
- Add `labels` keys `online`, `offline`, `offlineMessage`, `chooseAgent`.
- Add axe-core accessibility tests, `size-limit` (gzipped bundle budget), a `lint` script, and a stricter CI workflow.

## 0.5.1
- Ship `llms.txt`, `AGENTS.md` and a generated `props.schema.json` in the package.
- Add TSDoc defaults and examples to every prop.

## 0.5.0
- Add `labels`, `showAfter`, `hidden` and `hideOnPaths`.
- Export `matchesPath` and the `ShowAfter` and `WhatsAppChatLabels` types.
- Add component tests (Vitest and Testing Library); CI now runs them.

## 0.4.0
- Add `variant`, `theme`, `accentColor`, `size`, `greeting`, `offset`, `zIndex`, `className`, `style`.
- Add `fields`, `hint`, `submitLabel`, `defaultMessage`, `messageTemplate`, `defaultOpen`, `onOpen`, `onClose` and `onSend`.

## 0.3.0
- Inject styles automatically; `injectStyles={false}` opts out.

## 0.2.0
- Use the real WhatsApp icon and add an icon-only launcher.

## 0.1.0
- Initial release.
