# WhatsApp Chat Widget for React

[![npm version](https://img.shields.io/npm/v/whatsapp-chat-widget-react)](https://www.npmjs.com/package/whatsapp-chat-widget-react)
[![npm weekly downloads](https://img.shields.io/npm/dw/whatsapp-chat-widget-react)](https://www.npmjs.com/package/whatsapp-chat-widget-react)
[![bundle size](https://img.shields.io/bundlephobia/minzip/whatsapp-chat-widget-react)](https://bundlephobia.com/package/whatsapp-chat-widget-react)
[![CI](https://github.com/mcdavidobioha/whatsapp-chat-widget-react-typescript/actions/workflows/ci.yml/badge.svg)](https://github.com/mcdavidobioha/whatsapp-chat-widget-react-typescript/actions/workflows/ci.yml)
[![license: MIT](https://img.shields.io/npm/l/whatsapp-chat-widget-react)](LICENSE)
[![types: TypeScript](https://img.shields.io/npm/types/whatsapp-chat-widget-react)](https://www.npmjs.com/package/whatsapp-chat-widget-react)

**[Try the live playground](https://mcdavidobioha.github.io/whatsapp-chat-widget-react-typescript/)**: change every option, try the AI and live chat, and copy the code.

[View on npm](https://www.npmjs.com/package/whatsapp-chat-widget-react) ·
[Try the live demo on StackBlitz](https://stackblitz.com/github/mcdavidobioha/whatsapp-chat-widget-react-typescript/tree/main/examples/stackblitz?file=main.tsx)

A floating contact form for React 18 and 19. It collects a name, subject, and message, then opens a draft in WhatsApp so the visitor can review and send it. No backend, no WhatsApp API key, no jQuery or Bootstrap, and no runtime dependencies.

![whatsapp-chat-widget-react demo: pick an agent, fill the form, polish the message with AI, and see the exact WhatsApp message](./assets/demo.gif)

![Agent picker with business hours in light, dark and right-to-left layouts](docs/widget-preview.png)

See [FEATURES.md](./FEATURES.md) for the full feature list, and [docs/ai-and-webhooks.md](./docs/ai-and-webhooks.md) for backend recipes (Claude, OpenAI, Cloudflare Workers, n8n).

## Why this widget

| | Typical floating WhatsApp button | This widget |
| --- | --- | --- |
| First message | Empty chat; the visitor starts from scratch | A short form (name, subject, message) so you get context up front |
| Who answers | One number | Optional picker for people or departments, each with its own hours and status |
| Outside hours | Looks the same | Online/offline status and a notice you control |
| Where it came from | Nothing | Optional page title, URL and UTM source appended to the message |
| Accessibility | Often an unlabelled icon | Labelled form, keyboard and focus handling, axe-tested |
| Languages | LTR only | RTL support and every string overridable |
| Dependencies | Varies | None. About 11 kB gzipped with every feature and the styles; live chat, AI and webhook helpers are optional |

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

## Bring-Your-Own-AI (BYO-AI)

`whatsapp-chat-widget-react` ships with **zero AI SDK bloat** and **never asks for API keys in the browser**. Instead, you connect your own backend proxy (Next.js, Cloudflare Worker, n8n, or LiteLLM) using the `ai` prop so your Claude, OpenAI, or Gemini keys stay safely on your server.

```text
Widget UI  ──▶  Your Backend (/api/whatsapp-ai)  ──▶  Claude / OpenAI / Ollama
(Browser)       (Holds secret API key safely)         (Returns polished text / routing)
```

### What it unlocks

- **One-click message polisher:** adds a **"Polish with AI"** button inside the textarea (with instant **Undo**) to turn rough visitor notes into clear, structured inquiries.
- **Smart department routing:** automatically classifies intent and routes messages to the right agent (for example *Sales* vs. *Support*).
- **Instant FAQ deflection:** optionally answers common questions right inside the widget before handing off to a human on WhatsApp.

### Option 1: fast setup with `createOpenAICompatibleAI`

Works out of the box with any OpenAI-compatible proxy endpoint (OpenAI, Claude via OpenRouter/LiteLLM, Cloudflare AI Gateway, Groq, or Ollama):

```tsx
import { WhatsAppChat } from 'whatsapp-chat-widget-react';
import { createOpenAICompatibleAI } from 'whatsapp-chat-widget-react/adapters';

// Create once, outside your component.
const ai = createOpenAICompatibleAI({
  endpoint: '/api/whatsapp-ai', // Your server proxy (never expose raw keys here)
  model: 'claude-3-5-haiku-latest',
  enableRouting: true,
});

export function App() {
  return (
    <WhatsAppChat
      phoneNumber="2348000000000"
      title="Support Team"
      agents={[
        { id: 'sales', name: 'Sales', phoneNumber: '2348000000001' },
        { id: 'support', name: 'Tech Support', phoneNumber: '2348000000002' },
      ]}
      ai={ai}
    />
  );
}
```

Put the facts you want answered instantly (opening hours, prices, delivery times) in the optional `systemPrompt`. The model is told to answer only from it and to leave `instantReply` empty otherwise.

### Option 2: custom `fetch` hooks (full control)

Prefer full control over your prompt or custom Anthropic/Gemini SDK calls? Pass your own async callbacks directly:

```tsx
<WhatsAppChat
  phoneNumber="2348000000000"
  ai={{
    polishMessage: async (draft, context) => {
      const res = await fetch('/api/polish', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ draft, pageTitle: context.title }),
      });
      const { polished } = await res.json();
      return polished;
    },
    routeAndTriage: async ({ message, agents }) => {
      const res = await fetch('/api/triage', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message, agents }),
      });
      return res.json(); // { suggestedAgentId?: 'sales', instantReply?: '...' }
    },
  }}
/>
```

`agents` in the triage payload carries only `id`, `name` and `role`. Phone numbers are never sent to your AI.

> **Security tip:** always point `endpoint` to a server route, edge function, or AI Gateway with rate limiting. Never place raw `sk-...` API keys in public frontend code. See [docs/ai-and-webhooks.md](./docs/ai-and-webhooks.md) for copy-pasteable Next.js and Cloudflare Worker proxy templates.

### How it behaves

- **`polishMessage(draft, pageContext)`** adds a "Polish with AI" button under the message field once the visitor has typed 10 characters. It shows a loading state, replaces the draft, and offers Undo to restore the visitor's own words. If your function throws, the text is left alone and a short notice appears.
- **`routeAndTriage({ name, subject, message })`** runs on submit, before sending. A `suggestedAgentId` that matches an entry in `agents` routes the message to that agent and shows a "Routed to Support" badge. An `instantReply` is shown in the widget with "That solved it" (ends it, nothing is sent) and "Still need a human on WhatsApp" (continues to WhatsApp or live chat). `refinedMessage` replaces the message that is sent. If your function throws, the visitor is sent through unchanged.
- Keep a short timeout on your own endpoint. The widget waits for `routeAndTriage` while showing "Checking…".

## Live chat, lead capture and widget control

Everything here is optional and off by default. With none of these props set, the widget behaves exactly as in 0.7.

| Prop | What it does |
| --- | --- |
| `transport` | `"handoff"` (default) opens WhatsApp with the draft. Pass an adapter with `mode: "live"` to chat inside the widget instead. |
| `ai` | `{ polishMessage?, routeAndTriage? }`: your own functions. The widget never calls an LLM or holds an API key. |
| `webhookUrl` | POSTs every submission as JSON without blocking the handoff (`sendBeacon`, falling back to `fetch` with `keepalive`). Failures are ignored. |
| `onBeforeHandoff` | Called with the submission before WhatsApp opens. An async callback is awaited for up to 1.5 seconds; its errors are ignored. |
| `onDeflection` | Called when a visitor answers an AI instant reply (`resolved: true` for "That solved it"). |
| `widgetId` | Keys the live conversation in `sessionStorage` so a reload keeps it. Default `"default"`. |

### Live chat

```tsx
import { WhatsAppChat } from 'whatsapp-chat-widget-react';
import { createWebhookTransport } from 'whatsapp-chat-widget-react/adapters';

// Create the transport once, outside your component.
const transport = createWebhookTransport({
  sendUrl: 'https://n8n.example.com/webhook/chat-send',
  pollUrl: 'https://n8n.example.com/webhook/chat-replies', // optional
  pollIntervalMs: 3000,                                    // optional
  headers: { Authorization: 'Bearer <token>' },            // optional
});

<WhatsAppChat phoneNumber="+2348012345678" transport={transport} widgetId="support" />
```

After the pre-chat form, the panel becomes a conversation: a `role="log"` thread (`aria-live="polite"`), a composer (`Enter` sends, `Shift+Enter` adds a line), delivery status on each message (Sending, Sent, Delivered, Not sent with Retry), and "Continue on WhatsApp app", which hands the transcript to `wa.me` at any time. The conversation is kept in `sessionStorage` until the visitor chooses "End chat". `phoneNumber` is optional in live mode; without it there is no handoff button.

**Your endpoint's contract** (`createWebhookTransport`):
- `sendUrl` receives a `POST` with a JSON `FormattedSubmission`: `name`, `subject`, `message`, `selectedAgent`, `pageContext`, `utm`, `timestamp` and `sessionId`. Reply `200`. A body of `{ "messageId": "..." }` is optional. Any non-2xx marks the message "Not sent" so the visitor can retry.
- `pollUrl` receives `GET ?since=<ms>&session=<sessionId>` and returns a JSON array, or `{ "messages": [...] }`, of `{ id, text, sender?: "agent" | "system", timestamp? }`. Duplicates are ignored by `id`. Polling pauses while the tab is hidden.

To write your own transport, implement `WhatsAppTransportAdapter`: `mode`, `sendMessage(payload)` and an optional `subscribe(onIncoming, { sessionId })` that returns an unsubscribe function. A websocket or Pusher channel fits the same shape.

#### Recipe: n8n or Make with the WhatsApp Cloud API

1. Add a Webhook node at `/chat-send`. Forward `message` to your number with the Cloud API "send message" call, and include `sessionId` in the message so replies can be matched.
2. When WhatsApp calls your Cloud API webhook with the reply, store `{ id, text, timestamp, session }` (n8n data table, Redis, a Google Sheet).
3. Add a second Webhook node at `/chat-replies` that returns the stored messages where `session` equals the query `session` and `timestamp` is greater than `since`.
4. Put both URLs in `createWebhookTransport`. Zapier works the same way using Catch Hook and a Storage step.

### Lead webhooks (Slack, HubSpot, anything)

```tsx
<WhatsAppChat
  phoneNumber="+2348012345678"
  includePageContext
  webhookUrl="https://hooks.slack.com/triggers/..."   // or a HubSpot, Zapier, Make or n8n webhook
  onBeforeHandoff={async (lead) => { await analytics.track('whatsapp_lead', lead); }}
/>
```

The payload is a `FormattedSubmission`: `name`, `subject`, `message`, `selectedAgent` (id, name, role; never phone numbers), `pageContext` (title, URL without query or hash, referrer), `utm` and `timestamp`. It is sent with `navigator.sendBeacon`, so the browser finishes the request even as the visitor moves to WhatsApp. Slack's own incoming webhooks expect `{ "text": ... }`, so point `webhookUrl` at a Slack Workflow webhook trigger, or at a Make/n8n scenario that formats the message. For HubSpot, use a workflow webhook trigger or a small serverless function that calls the Forms API with your portal ID.

`webhookUrl` needs CORS to allow a `POST` with `Content-Type: application/json`; Zapier, Make and n8n webhooks already do. When `onBeforeHandoff` is async and the browser's click activation has run out, the widget shows an "Open WhatsApp" button instead of a popup the browser would block. With no async callbacks, WhatsApp opens synchronously on submit.

### Control the widget from your own code

```tsx
import { WhatsAppChat, WhatsAppWidgetProvider, useWhatsAppWidget } from 'whatsapp-chat-widget-react';

function PricingCard() {
  const widget = useWhatsAppWidget();
  return <button onClick={() => widget.openWithDraft({ subject: 'Pro plan', message: 'I would like to know more about Pro.', agentId: 'sales' })}>
    Ask about Pro
  </button>;
}

<WhatsAppWidgetProvider>
  <WhatsAppChat agents={agents} />
  <PricingCard />
</WhatsAppWidgetProvider>
```

`useWhatsAppWidget()` returns `{ isOpen, open, close, toggle, openWithDraft }`. `openWithDraft` opens the form, fills the fields you pass, selects the agent, and focuses the first field that is still empty. Calls made before the widget is on screen (for example while `showAfter` is waiting) run as soon as it appears. `<WhatsAppChat />` still works on its own; the provider is only needed when you use the hook, and it adds under 0.5 kB.

Without React, the same methods are on the global: `WhatsAppChatWidget.open()`, `.close()`, `.toggle()`, `.openWithDraft({ ... })` and the `.isOpen` property.

## Use without React (CDN / HTML / WordPress)

Not on React? `dist/standalone.global.js` is the same widget as one dependency-free script: same markup, same styles, same keyboard and screen reader behavior. It works on plain HTML, WordPress, Webflow, Shopify, Squarespace and anything else that lets you add a `<script>` tag.

**Zero JavaScript to write:**

```html
<script
  src="https://unpkg.com/whatsapp-chat-widget-react@0.8.0/dist/standalone.global.js"
  data-phone="+2348012345678"
  data-title="Chat with Acme"
  data-hint="We usually reply within minutes."
  data-theme="brand"
  data-position="bottom-right"
  data-greeting="Questions? Ask us here."
  defer
></script>
```

Also on jsDelivr: `https://cdn.jsdelivr.net/npm/whatsapp-chat-widget-react@0.8.0/dist/standalone.global.js`. Pin a version in production.

To make the browser refuse a tampered file, add Subresource Integrity to a pinned version. The hash for 0.8.0 is:

```html
<script
  src="https://cdn.jsdelivr.net/npm/whatsapp-chat-widget-react@0.8.0/dist/standalone.global.js"
  integrity="sha384-U6N1gok5xf5rct/3nSeCFVawnzbrR59BPOB13LXoQ2ABZ6TqK3nnV3LUBmeFllG5"
  crossorigin="anonymous"
  data-phone="+2348012345678"
  defer
></script>
```

For another version, compute it with `curl -sL <url> | openssl dgst -sha384 -binary | openssl base64 -A`.

**Or start it from JavaScript** for anything the attributes cannot express (callbacks, agents, hours):

```html
<script src="https://unpkg.com/whatsapp-chat-widget-react@0.8.0/dist/standalone.global.js"></script>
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

**Size.** About 11 kB gzipped, with the stylesheet inlined. The standalone build supports the lead webhook, `onBeforeHandoff`, the `toggle`, `openWithDraft` and `isOpen` methods, and the AI options. Live chat (`transport`) is React-only for now. The AI helpers work here too: `ai: WhatsAppChatWidget.createOpenAICompatibleAI({ ... })`.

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
