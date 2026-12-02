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
  /** Alias of `onSubmit`, matching the React prop name. */
  onSend?: (details: MessageDetails, agent?: WhatsAppAgent) => void;
}
