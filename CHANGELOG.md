# Changelog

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
