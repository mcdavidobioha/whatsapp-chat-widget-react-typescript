# WhatsApp Chat Widget for React

[![npm version](https://img.shields.io/npm/v/whatsapp-chat-widget-react)](https://www.npmjs.com/package/whatsapp-chat-widget-react)
[![bundle size](https://img.shields.io/bundlephobia/minzip/whatsapp-chat-widget-react)](https://bundlephobia.com/package/whatsapp-chat-widget-react)
[![CI](https://github.com/mcdavidobioha/whatsapp-chat-widget-react-typescript/actions/workflows/ci.yml/badge.svg)](https://github.com/mcdavidobioha/whatsapp-chat-widget-react-typescript/actions/workflows/ci.yml)
[![license: MIT](https://img.shields.io/npm/l/whatsapp-chat-widget-react)](LICENSE)
[![types: TypeScript](https://img.shields.io/npm/types/whatsapp-chat-widget-react)](https://www.npmjs.com/package/whatsapp-chat-widget-react)

[View on npm](https://www.npmjs.com/package/whatsapp-chat-widget-react) ·
[Try the live demo on StackBlitz](https://stackblitz.com/github/mcdavidobioha/whatsapp-chat-widget-react-typescript/tree/main/examples/stackblitz?file=main.tsx)

A floating contact form for React 18 and 19. It collects a name, subject, and message, then opens a draft in WhatsApp so the visitor can review and send it. No backend, no WhatsApp API key, no jQuery or Bootstrap, and no runtime dependencies.

![Agent picker with business hours in light, dark and right-to-left layouts](docs/widget-preview.png)

## Why this widget

| | Typical floating WhatsApp button | This widget |
| --- | --- | --- |
| First message | Empty chat; the visitor starts from scratch | A short form (name, subject, message) so you get context up front |
| Who answers | One number | Optional picker for people or departments, each with its own hours and status |
| Outside hours | Looks the same | Online/offline status and a notice you control |
| Where it came from | Nothing | Optional page title, URL and UTM source appended to the message |
| Accessibility | Often an unlabelled icon | Labelled form, keyboard and focus handling, axe-tested |
| Languages | LTR only | RTL support and every string overridable |
| Dependencies | Varies | None. About 7 kB gzipped including styles |

## Install

```sh
npm install whatsapp-chat-widget-react
```

```tsx
import { WhatsAppChat } from 'whatsapp-chat-widget-react';

export default function App() {
  return <WhatsAppChat phoneNumber="+12025550123" title="How can we help?" />;
}
```

Use a WhatsApp-enabled number with its country code. The widget injects its own styles the first time it renders, so no CSS import is needed. To manage the CSS yourself (for example under a strict Content Security Policy), pass `injectStyles={false}` and import `whatsapp-chat-widget-react/styles.css` once in your entry point or root layout.

## Props

### Basics

| Prop | Meaning | Default |
| --- | --- | --- |
| `phoneNumber` | International number of 7–15 digits, optional leading `+`, no spaces or dashes. Required unless `agents` is set. | none |
| `title` | Heading inside the form | `Contact us` |
| `buttonLabel` | Launcher text (also its accessible name in the icon variant) | `Chat on WhatsApp` |
| `position` | `bottom-right`, `bottom-left`, or the direction-aware `bottom-end` / `bottom-start` | `bottom-right` |
| `dir` | `ltr`, `rtl`, or `auto` (follow the page) | `auto` |

### Agents and business hours

| Prop | Meaning | Default |
| --- | --- | --- |
| `agents` | `{ id, name, role?, phoneNumber, avatar?, businessHours? }[]`. Two or more show a picker; the chat goes to the selected agent's number. One agent is used directly. | none |
| `businessHours` | `{ enabled?, timezone, schedule, offlineMessage?, allowOfflineMessages? }`. Shows an online/offline indicator and an offline notice. Used by agents that have no hours of their own. | none |

```tsx
<WhatsAppChat
  agents={[
    { id: 'sales', name: 'Ada Obi', role: 'Sales', phoneNumber: '+2348011111111' },
    { id: 'support', name: 'Tunde Bello', role: 'Support', phoneNumber: '+2348022222222',
      businessHours: { timezone: 'Africa/Lagos', schedule: { mon: ['08:00', '20:00'], tue: ['08:00', '20:00'] } } },
  ]}
  businessHours={{
    timezone: 'Africa/Lagos',
    schedule: { mon: ['09:00', '17:00'], tue: ['09:00', '17:00'], wed: ['09:00', '17:00'], thu: ['09:00', '17:00'], fri: ['09:00', '17:00'], sat: null },
    offlineMessage: 'We reply Monday to Friday, 9am to 5pm (WAT).',
  }}
/>
```

- `schedule` keys are day names or their first three letters (`mon`, `Monday`). A time range is `["09:00", "17:00"]` in 24-hour time, start inclusive and end exclusive. Use `null` or leave a day out for closed. Ranges cannot cross midnight.
- The status uses `Intl.DateTimeFormat` with your `timezone`, so it follows daylight saving changes and does not depend on the visitor's timezone.
- Closed visitors can still leave a message, since WhatsApp is asynchronous. Set `allowOfflineMessages: false` to disable sending while closed.
- A broken schedule or timezone fails open (shows as open) and logs one console warning.

### Page context and attribution

| Prop | Meaning | Default |
| --- | --- | --- |
| `includePageContext` | `true`, or `{ includeUrl?, includeTitle?, includeUtm?, includeReferrer?, label? }`. Appends a footer to the message. | `false` |

```text
Hi, I'd like a quote.

---
Page: Pricing
URL: https://example.com/pricing
Source: newsletter / spring-sale
```

The URL is the origin and path only. The query string and hash are never included, because they can carry tokens. UTM values come from the current query string; the referrer is off unless `includeReferrer` is set. All values are stripped of line breaks.

### Appearance

| Prop | Meaning | Default |
| --- | --- | --- |
| `variant` | `pill` (icon and label) or `icon` (round icon only) | `pill` |
| `theme` | `green`, `brand` (bright WhatsApp green), `light`, `dark`, or `auto` (the panel follows the visitor's light/dark setting) | `green` |
| `accentColor` | Any CSS color, overriding the theme | from theme |
| `size` | `sm`, `md`, or `lg` | `md` |
| `greeting` | Bubble above the closed launcher | none |
| `showNotificationDot` | Small dot on the launcher until the widget is first opened | `false` |
| `offset` | `{ x, y }` distance from the screen edges in pixels | `16` |
| `zIndex` | Stacking order | `1000` |
| `className`, `style` | Applied to the root element | none |

### Form and message

| Prop | Meaning | Default |
| --- | --- | --- |
| `fields` | `{ name?: boolean, subject?: boolean }`; set one to `false` to hide it | both shown |
| `hint` | Helper text under the title | `Prepare a draft here, then review and send it in WhatsApp.` |
| `submitLabel` | Submit button text | `Open in WhatsApp` |
| `defaultMessage` | Pre-fills the message field | empty |
| `messageTemplate` | `(details) => string` that builds the text sent to WhatsApp. `details` is `{ name, subject, message, page? }`. | name, subject, message, page footer |
| `labels` | Override any built-in text: `name`, `subject`, `message`, `close`, `fillAll`, `invalidNumber`, `online`, `offline`, `offlineMessage`, `chooseAgent` | English |

### Visibility and open state

| Prop | Meaning | Default |
| --- | --- | --- |
| `isOpen`, `onOpenChange` | Control the open state yourself (for example from a "Chat with us" button elsewhere on the page) | uncontrolled |
| `defaultOpen` | Start open when uncontrolled | `false` |
| `showAfter` | Delay the launcher: milliseconds, or `{ ms, scrollPercent }` to also wait for scrolling | immediately |
| `hidden` | Hide the widget entirely | `false` |
| `hideOnPaths` | Pathnames to hide on; `*` matches anything, such as `/checkout/*`. Follows client-side navigation. | none |
| `onOpen`, `onClose` | Called when the form opens or closes | none |
| `onSend` | Called with the form details (and the selected agent, if any) when the visitor opens WhatsApp | none |
| `injectStyles` | Inject the widget CSS automatically; `false` to import `styles.css` yourself | `true` |

```tsx
const [open, setOpen] = useState(false);

<button onClick={() => setOpen(true)}>Talk to sales</button>
<WhatsAppChat phoneNumber="+12025550123" isOpen={open} onOpenChange={setOpen} />
```

### Recipes

```tsx
// Round icon in the bottom-left corner, dark panel on dark-mode devices
<WhatsAppChat phoneNumber="+12025550123" variant="icon" position="bottom-left" theme="auto" />

// Arabic, right-to-left
<WhatsAppChat phoneNumber="+9715551234" dir="rtl" position="bottom-end"
  labels={{ name: 'الاسم', subject: 'الموضوع', message: 'الرسالة', close: 'إغلاق', fillAll: 'يرجى ملء جميع الحقول.' }}
  title="كيف يمكننا مساعدتك؟" submitLabel="فتح في واتساب" buttonLabel="تحدث عبر واتساب" />

// Message-only form with a custom format
<WhatsAppChat phoneNumber="+12025550123" fields={{ name: false, subject: false }}
  messageTemplate={({ message }) => `[Website] ${message}`} />

// Analytics
<WhatsAppChat phoneNumber="+12025550123" onSend={(d, agent) => track('whatsapp_sent', { agent: agent?.id })} />
```

### Theming with CSS variables

Set these on the widget or any ancestor, or use the props above:

| Variable | Controls |
| --- | --- |
| `--wa-primary` | Launcher and button color |
| `--wa-bg` | Panel background |
| `--wa-text` | Panel text color |
| `--wa-radius` | Panel corner radius |
| `--wa-z-index` | Stacking order |

Layout uses CSS logical properties, so margins, padding and the `bottom-end` / `bottom-start` positions flip automatically in right-to-left pages.

## Use without React (CDN / HTML / WordPress)

Not on React? `dist/standalone.global.js` is the same widget as one dependency-free script: same markup, same styles, same keyboard and screen reader behavior. It works on plain HTML, WordPress, Webflow, Shopify, Squarespace and anything else that lets you add a `<script>` tag.

**Zero JavaScript to write:**

```html
<script
  src="https://unpkg.com/whatsapp-chat-widget-react@0.7.0/dist/standalone.global.js"
  data-phone="+2348012345678"
  data-title="Chat with Acme"
  data-hint="We usually reply within minutes."
  data-theme="brand"
  data-position="bottom-right"
  data-greeting="Questions? Ask us here."
  defer
></script>
```

Also on jsDelivr: `https://cdn.jsdelivr.net/npm/whatsapp-chat-widget-react@0.7.0/dist/standalone.global.js`. Pin a version in production.

To make the browser refuse a tampered file, add Subresource Integrity to a pinned version. The hash for 0.7.0 is:

```html
<script
  src="https://cdn.jsdelivr.net/npm/whatsapp-chat-widget-react@0.7.0/dist/standalone.global.js"
  integrity="sha384-IlDGvGsHvHLttOy8D6RqvtcknnxcnjpuNeT4jSJJM8OMB915yM1Auu1tLxxJvHwe"
  crossorigin="anonymous"
  data-phone="+2348012345678"
  defer
></script>
```

For another version, compute it with `curl -sL <url> | openssl dgst -sha384 -binary | openssl base64 -A`.

**Or start it from JavaScript** for anything the attributes cannot express (callbacks, agents, hours):

```html
<script src="https://unpkg.com/whatsapp-chat-widget-react@0.7.0/dist/standalone.global.js"></script>
<script>
  WhatsAppChatWidget.init({
    agents: [
      { id: 'sales', name: 'Ada Obi', role: 'Sales', phoneNumber: '+2348011111111' },
      { id: 'support', name: 'Tunde Bello', role: 'Support', phoneNumber: '+2348022222222' },
    ],
    businessHours: { timezone: 'Africa/Lagos', schedule: { mon: ['09:00', '17:00'], tue: ['09:00', '17:00'] } },
    includePageContext: true,
    onSubmit: (details, agent) => console.log('lead', details, agent),
  });
</script>
```

| API | What it does |
| --- | --- |
| `WhatsAppChatWidget.init(config)` | Create the widget. Calling it again replaces the existing one. |
| `.open()` / `.close()` | Open or close the form (for your own "Chat with us" buttons). |
| `.destroy()` | Remove the widget, its styles, timers and listeners. |

`config` takes the same options as the React props: `phoneNumber`, `agents`, `businessHours`, `includePageContext`, `title`, `hint`, `buttonLabel`, `submitLabel`, `position`, `dir`, `variant`, `size`, `theme`, `accentColor`, `offset`, `zIndex`, `greeting`, `showNotificationDot`, `fields`, `messageTemplate`, `defaultMessage`, `defaultOpen`, `labels`, `showAfter`, `onOpen`, `onClose`, `onSend`. It adds `onSubmit` (same as `onSend`), `deepLink` (open the `whatsapp://send` app link instead of `wa.me`) and `shadowDom`.

**`data-*` attributes.** Any option works as a kebab-case attribute: `data-show-after="3000"`, `data-show-notification-dot="true"`. Objects and arrays take JSON: `data-agents='[{"id":"a","name":"Ada","phoneNumber":"+2348011111111"}]'`. `data-config='{...}'` takes the whole config as JSON, and a `data-*` attribute wins over the same key in it. `data-account-name` and `data-welcome-message` are aliases for `data-title` and `data-hint`. Auto-start needs `data-phone` or `data-config` on the tag.

**Style isolation.** By default the widget renders inside a Shadow DOM, so your site's CSS cannot restyle it and its CSS cannot leak out. Set `shadowDom: false` (or `data-shadow-dom="false"`) to render in the page instead, for example to style it with your own CSS; the stylesheet is then injected once, however many times `init` runs. `--wa-primary`, `--wa-bg`, `--wa-text`, `--wa-radius` and `--wa-z-index` set on `:root` pass through the Shadow DOM boundary.

**Size.** About 7.7 kB gzipped, with the stylesheet inlined. The React package is unchanged and stays tree-shakeable.

## Accessibility

- The form is a labelled `<form>`; every field has a visible `<label>`, and errors are announced (`role="alert"`).
- The launcher exposes `aria-expanded` and `aria-controls`. The icon variant keeps its text label for screen readers.
- Opening moves focus to the first field; `Escape` closes the form and returns focus to the launcher.
- The agent picker is a native radio group in a `fieldset`, so arrow keys and screen readers work as expected. Online and offline status is text, never only a color.
- Colors meet WCAG AA contrast in the built-in themes; decorative icons and dots are hidden from assistive technology.
- The test suite runs `axe-core` against the launcher, the open form with agents and hours, and the icon variant. Automated checks do not replace testing with real assistive technology, so please [open an issue](https://github.com/mcdavidobioha/whatsapp-chat-widget-react-typescript/issues) if you find a barrier.

## Server rendering

The widget is a client component (`"use client"`). Business hours and page context are computed after mount, so server and client markup match and there are no hydration warnings.

## Using this with AI assistants

The package ships [`llms.txt`](llms.txt), [`AGENTS.md`](AGENTS.md) and a machine-readable [`props.schema.json`](props.schema.json), and every prop has TSDoc with defaults and examples, so editors and coding assistants can use the widget without guessing prop names.

## Develop

Use Node.js 22 (or 20.19+ for the library build; the component tests need Node 22).

```sh
npm ci
npm run dev        # Vite demo
npm run lint       # strict type check
npm test           # build, Node tests, component and accessibility tests
npm run size       # gzipped bundle size against the limit in package.json
```

## License

[MIT](LICENSE). This project is not affiliated with WhatsApp.

Looking for the original JavaScript implementation? See the separate [jQuery WhatsApp Chat](https://github.com/mcdavidobioha/whatsapp-chat-jquery) repository.
