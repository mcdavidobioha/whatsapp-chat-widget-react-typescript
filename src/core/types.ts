/** Types shared by the React component and the standalone script. No framework imports. */

export interface BusinessHoursConfig {
  /** Set to false to ignore the schedule and always show as open. @default true */
  enabled?: boolean;
  /** IANA timezone of the schedule, e.g. `Africa/Lagos`. */
  timezone: string;
  /**
   * Opening hours per day as `["09:00", "17:00"]` (24h, start inclusive, end exclusive), or `null` for closed.
   * Keys are day names or their first three letters, e.g. `mon` or `monday`. A missing day is closed.
   */
  schedule: Record<string, [string, string] | null>;
  /** Shown when outside hours. */
  offlineMessage?: string;
  /** When false, sending is disabled while closed. @default true */
  allowOfflineMessages?: boolean;
}

export interface PageContextOptions {
  /** Include the page URL (origin and path only; the query string and hash are never included). @default true */
  includeUrl?: boolean;
  /** Include the page title. @default true */
  includeTitle?: boolean;
  /** Include `utm_*` parameters from the query string. @default true */
  includeUtm?: boolean;
  /** Include the referring page (origin and path only). @default false */
  includeReferrer?: boolean;
  /** Label for the title line. @default "Page" */
  label?: string;
}

export type UtmKey = 'utm_source' | 'utm_medium' | 'utm_campaign' | 'utm_term' | 'utm_content';

export interface PageContext {
  title?: string;
  url?: string;
  utm: Partial<Record<UtmKey, string>>;
  referrer?: string;
  /** The formatted footer appended to the message. */
  text: string;
}

export interface PageEnvironment {
  href: string;
  title: string;
  referrer: string;
}

export interface MessageDetails {
  name: string;
  subject: string;
  message: string;
  /** Present when `includePageContext` is enabled. */
  page?: PageContext;
}

export interface WhatsAppAgent {
  /** Unique id, used as the radio value and React key. */
  id: string;
  /** Display name. */
  name: string;
  /** Role or department, e.g. "Sales". */
  role?: string;
  /** This agent's WhatsApp number in international format. */
  phoneNumber: string;
  /** Image URL for the avatar. Initials are shown when omitted. */
  avatar?: string;
  /** This agent's hours. Falls back to the top-level `businessHours`. */
  businessHours?: BusinessHoursConfig;
}

export interface ShowAfter {
  /** Wait this many milliseconds. */
  ms?: number;
  /** Wait until the visitor has scrolled this percentage of the page (0–100). */
  scrollPercent?: number;
}

export interface WhatsAppChatLabels {
  name: string;
  subject: string;
  message: string;
  /** Accessible name of the close button. */
  close: string;
  /** Shown when a required field is empty. */
  fillAll: string;
  /** Shown when the phone number is invalid. */
  invalidNumber: string;
  /** Status text for an open business. */
  online: string;
  /** Status text for a closed business. */
  offline: string;
  /** Default notice shown outside business hours. */
  offlineMessage: string;
  /** Legend of the agent picker. */
  chooseAgent: string;
  /** "Polish with AI" button (needs `ai.polishMessage`). */
  polish: string;
  polishing: string;
  /** Restores the text from before the AI draft. */
  undo: string;
  /** Announced to screen readers after the AI replaced the draft. */
  polished: string;
  polishFailed: string;
  /** Badge after AI routing. `{name}` is replaced with the agent's name. */
  routedTo: string;
  /** Submit button text while `ai.routeAndTriage` is running. */
  thinking: string;
  instantReplyTitle: string;
  solved: string;
  needHuman: string;
  resolved: string;
  /** Shown when the browser needs a fresh click before it will open WhatsApp. */
  handoffReady: string;
  openWhatsApp: string;
  /** Live chat. */
  conversation: string;
  composer: string;
  send: string;
  sending: string;
  sent: string;
  delivered: string;
  sendFailed: string;
  retry: string;
  continueOnWhatsApp: string;
  endChat: string;
  you: string;
  agent: string;
}


/** Options for the standalone (`<script>` tag) widget. The same options work in `init()` and as `data-*` attributes. */
export interface WhatsAppWidgetConfig {
  /** WhatsApp number in international format. Required unless `agents` is set. */
  phoneNumber?: string;
  /** People or departments to choose from. */
  agents?: WhatsAppAgent[];
  /** Opening hours; shows online/offline status and an offline notice. */
  businessHours?: BusinessHoursConfig;
  /** Append the page title, URL, UTM parameters and optionally referrer to the message. */
  includePageContext?: boolean | PageContextOptions;
  title?: string;
  buttonLabel?: string;
  position?: 'bottom-right' | 'bottom-left' | 'bottom-end' | 'bottom-start';
  dir?: 'ltr' | 'rtl' | 'auto';
  variant?: 'pill' | 'icon';
  size?: 'sm' | 'md' | 'lg';
  theme?: 'green' | 'brand' | 'dark' | 'light' | 'auto';
  accentColor?: string;
  offset?: { x?: number; y?: number };
  zIndex?: number;
  greeting?: string;
  showNotificationDot?: boolean;
  hint?: string;
  submitLabel?: string;
  defaultMessage?: string;
  fields?: { name?: boolean; subject?: boolean };
  messageTemplate?: (details: MessageDetails) => string;
  defaultOpen?: boolean;
  /** Stable ID for this widget; keys the live chat in sessionStorage. */
  widgetId?: string;
  labels?: Partial<WhatsAppChatLabels>;
  /** Delay the launcher by milliseconds, or until the visitor scrolls. */
  showAfter?: number | ShowAfter;
  /** Render inside a Shadow DOM so the host page's CSS cannot affect the widget. @default true */
  shadowDom?: boolean;
  /** Open the WhatsApp app link (`whatsapp://send`) instead of `https://wa.me`. @default false */
  deepLink?: boolean;
  onOpen?: () => void;
  onClose?: () => void;
  /** Called with the form details (and the chosen agent) just before WhatsApp opens. */
  onSubmit?: (details: MessageDetails, agent?: WhatsAppAgent) => void;
  /** Bring-your-own-AI hooks. Build them with `createOpenAICompatibleAI` (available as `WhatsAppChatWidget.createOpenAICompatibleAI`). */
  ai?: WhatsAppAIConfig;
  /** Called when the visitor answers an AI instant reply. */
  onDeflection?: (event: { reply: string; resolved: boolean; submission: FormattedSubmission }) => void;
  /** Alias of `onSubmit`, matching the React prop name. */
  onSend?: (details: MessageDetails, agent?: WhatsAppAgent) => void;
  /** POST every submission to this URL as JSON, without blocking the handoff (beacon, falling back to keepalive fetch). */
  webhookUrl?: string;
  /** Called with the submission before WhatsApp opens. Awaited for up to 1.5 seconds; errors are ignored. */
  onBeforeHandoff?: (payload: FormattedSubmission) => void | Promise<void>;
}

/** The details of one submission, as sent to a transport, webhook or `onBeforeHandoff`. */
export interface FormattedSubmission {
  name: string;
  subject: string;
  message: string;
  /** The agent the chat is routed to, if any. Phone numbers are not included. */
  selectedAgent?: { id: string; name: string; role?: string };
  /** Page title, URL (no query or hash) and referrer, when `includePageContext` is on. */
  pageContext?: { title?: string; url?: string; referrer?: string };
  /** UTM parameters from the page URL. Empty when `includePageContext` is off. */
  utm: Partial<Record<UtmKey, string>>;
  /** Milliseconds since the epoch. */
  timestamp: number;
  /** Live chat only: identifies the conversation so replies can be routed back to it. */
  sessionId?: string;
}

/** A message arriving from the other side of a live chat. */
export interface IncomingMessage {
  id: string;
  text: string;
  sender: 'agent' | 'system';
  /** Milliseconds since the epoch. */
  timestamp: number;
}

/** How the widget delivers a conversation. `handoff` opens WhatsApp; `live` chats inside the widget. */
export interface WhatsAppTransportAdapter {
  mode: 'handoff' | 'live';
  /** Deliver a message. Reject to mark it as failed (the visitor can retry). */
  sendMessage: (payload: FormattedSubmission) => Promise<{ messageId?: string; status: 'sent' | 'delivered' }>;
  /** Start receiving replies. Return a function that stops. `context.sessionId` identifies the conversation. */
  subscribe?: (onIncomingMessage: (message: IncomingMessage) => void, context?: { sessionId: string }) => () => void;
}

/** An agent as shown to the AI: id, name and role only. Phone numbers are never sent. */
export interface AgentConfig {
  id: string;
  name: string;
  role?: string;
}

/** Bring-your-own-AI hooks. The widget never calls an LLM itself and never sees an API key. */
export interface WhatsAppAIConfig {
  /** Rewrite the visitor's draft. Powers the "Polish with AI" button (shown once the draft has 10 or more characters). */
  polishMessage?: (draft: string, context: PageContext) => Promise<string>;
  /** Runs on submit, before sending. Can pick an agent, answer instantly, or refine the message. Failures are ignored. */
  routeAndTriage?: (payload: { name: string; subject: string; message: string; agents?: AgentConfig[] }) => Promise<{
    suggestedAgentId?: string;
    instantReply?: string;
    refinedMessage?: string;
  }>;
}

/** Values for `openWithDraft`. */
export interface WidgetDraft {
  name?: string;
  subject?: string;
  message?: string;
  /** Selects this agent when it exists in `agents`. */
  agentId?: string;
}
