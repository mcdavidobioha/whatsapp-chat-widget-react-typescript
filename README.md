# WhatsApp Chat Widget for React

[View on npm: `whatsapp-chat-widget-react`](https://www.npmjs.com/package/whatsapp-chat-widget-react) ·
[Try the live demo on StackBlitz](https://stackblitz.com/github/mcdavidobioha/whatsapp-chat-widget-react-typescript/tree/main/examples/stackblitz?file=main.tsx)

A floating contact form for React 18 and 19. It collects a name, subject, and message, then opens a draft in WhatsApp so the visitor can review and send it. The widget needs no backend and uses no jQuery, Bootstrap, or WhatsApp API key.

![React demo with the contact form open](docs/widget-preview.png)

## Install

Install [`whatsapp-chat-widget-react` from npm](https://www.npmjs.com/package/whatsapp-chat-widget-react):

```sh
npm install whatsapp-chat-widget-react
```

```tsx
import { WhatsAppChat } from 'whatsapp-chat-widget-react';

export default function App() {
  return (
    <WhatsAppChat
      phoneNumber="+12025550123"
      title="How can we help?"
    />
  );
}
```

Replace the example with a WhatsApp-enabled number that includes its country code. The widget injects its own styles the first time it renders, so no CSS import is needed. To manage the CSS yourself (for example under a strict Content Security Policy), pass `injectStyles={false}` and import `whatsapp-chat-widget-react/styles.css` once in your entry point or root layout.

### Props

**Basic**

| Prop | Meaning | Default |
| --- | --- | --- |
| `phoneNumber` | International number of 7–15 digits, with an optional leading `+`. Omit spaces, dashes, and local dialing prefixes. | Required |
| `title` | Heading inside the form | `Contact us` |
| `buttonLabel` | Launcher text (also its accessible name in the icon variant) | `Chat on WhatsApp` |
| `position` | `bottom-right` or `bottom-left` | `bottom-right` |

**Appearance**

| Prop | Meaning | Default |
| --- | --- | --- |
| `variant` | `pill` (icon and label) or `icon` (round icon only) | `pill` |
| `theme` | `green`, `brand` (bright WhatsApp green), `dark`, or `light` | `green` |
| `accentColor` | Any CSS color, overriding the theme | from theme |
| `size` | `sm`, `md`, or `lg` | `md` |
| `greeting` | Bubble above the closed launcher, such as `Chat with us 👋` | none |
| `offset` | `{ x, y }` distance from the screen edges in pixels | `16` |
| `zIndex` | Stacking order | `1000` |
| `className`, `style` | Applied to the root element | none |

**Form and message**

| Prop | Meaning | Default |
| --- | --- | --- |
| `fields` | `{ name?: boolean, subject?: boolean }`; set one to `false` to hide it | both shown |
| `hint` | Helper text under the title | `Prepare a draft here, then review and send it in WhatsApp.` |
| `submitLabel` | Submit button text | `Open in WhatsApp` |
| `defaultMessage` | Pre-fills the message field | empty |
| `messageTemplate` | `(details) => string` that builds the text sent to WhatsApp | `Name`, `Subject`, then message |

**Visibility and text**

| Prop | Meaning | Default |
| --- | --- | --- |
| `showAfter` | Delay the launcher: milliseconds, or `{ ms, scrollPercent }` to also wait for scrolling | immediately |
| `hidden` | Hide the widget entirely | `false` |
| `hideOnPaths` | Pathnames to hide on; `*` matches anything, such as `/checkout/*`. Follows client-side navigation. | none |
| `labels` | Override built-in text: `name`, `subject`, `message`, `close`, `fillAll`, `invalidNumber` | English |

**Behavior**

| Prop | Meaning | Default |
| --- | --- | --- |
| `defaultOpen` | Start with the form open | `false` |
| `onOpen`, `onClose` | Called when the form opens or closes | none |
| `onSend` | Called with `{ name, subject, message }` when the visitor opens WhatsApp | none |
| `injectStyles` | Inject the widget CSS automatically; set `false` to import `styles.css` yourself | `true` |

### Recipes

```tsx
// Round icon in the bottom-left corner
<WhatsAppChat phoneNumber="+12025550123" variant="icon" position="bottom-left" />

// Message-only form with a custom message format
<WhatsAppChat
  phoneNumber="+12025550123"
  fields={{ name: false, subject: false }}
  messageTemplate={({ message }) => `[Website] ${message}`}
/>

// French labels, shown after 5 seconds, hidden at checkout
<WhatsAppChat
  phoneNumber="+12025550123"
  showAfter={5000}
  hideOnPaths={['/checkout/*']}
  labels={{ name: 'Nom', subject: 'Sujet', message: 'Message', close: 'Fermer', fillAll: 'Veuillez tout remplir.' }}
/>

// Analytics
<WhatsAppChat phoneNumber="+12025550123" onSend={(d) => track('whatsapp_sent', { subject: d.subject })} />
```

### Theming with CSS variables

Set these on `.wcr-widget` (or pass `accentColor`): `--wcr-accent`, `--wcr-on-accent`, `--wcr-border`, `--wcr-x`, `--wcr-y`.

The form encodes punctuation, emoji, and line breaks before handing the draft to `wa.me`. The widget does not store the form data or send the message itself. The package exports ESM and includes TypeScript declarations.

## Using this with AI assistants

The package ships [`llms.txt`](llms.txt), [`AGENTS.md`](AGENTS.md) and a machine-readable [`props.schema.json`](props.schema.json), and every prop has TSDoc with defaults and examples, so editors and coding assistants can use the widget without guessing prop names.

## Run the demo or check the npm package

Use Node.js 20.19+ (20.x) or 22.12+ for the development tools.

```sh
npm ci
npm run dev
npm test
npm pack --dry-run
```

## License

[MIT](LICENSE). This project is not affiliated with WhatsApp.

Looking for the original JavaScript implementation? See the separate [jQuery WhatsApp Chat](https://github.com/mcdavidobioha/whatsapp-chat-jquery) repository.
