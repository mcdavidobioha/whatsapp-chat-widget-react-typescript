import type {
  BusinessHoursConfig, MessageDetails, PageContext, PageContextOptions, PageEnvironment, UtmKey, WhatsAppChatLabels,
} from './types.js';

// ---- Business hours ----

const DAYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'] as const;
const warned = new Set<string>();

function warnOnce(message: string) {
  if (warned.has(message)) return;
  warned.add(message);
  console.warn(`[whatsapp-chat-widget-react] ${message}`);
}

function toMinutes(value: string): number | null {
  const match = /^(\d{1,2}):(\d{2})$/.exec(value.trim());
  if (!match) return null;
  const minutes = Number(match[1]) * 60 + Number(match[2]);
  return Number(match[2]) < 60 && minutes <= 24 * 60 ? minutes : null;
}

function normalizeDay(key: string) {
  return key.trim().slice(0, 3).toLowerCase();
}

/** Whether the schedule is open at `now`. A broken schedule or timezone fails open, with one console warning. */
export function isOpenNow(hours: BusinessHoursConfig, now: Date = new Date()): boolean {
  if (hours.enabled === false) return true;
  let weekday: string;
  let minutesNow: number;
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: hours.timezone,
      weekday: 'short',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    }).formatToParts(now);
    const get = (type: string) => {
      const part = parts.find((item) => item.type === type);
      return part ? part.value : '';
    };
    weekday = get('weekday').toLowerCase().slice(0, 3);
    minutesNow = Number(get('hour')) * 60 + Number(get('minute'));
  } catch {
    warnOnce(`Invalid businessHours.timezone "${hours.timezone}". Treating the business as open.`);
    return true;
  }
  if (!DAYS.includes(weekday as (typeof DAYS)[number])) return true;

  const entry = Object.entries(hours.schedule).find(([key]) => normalizeDay(key) === weekday);
  if (!entry || entry[1] === null || entry[1] === undefined) return false;
  const [start, end] = entry[1];
  const from = toMinutes(start);
  const to = toMinutes(end);
  if (from === null || to === null || to <= from) {
    warnOnce(`Invalid businessHours.schedule range for "${entry[0]}". Treating the business as open.`);
    return true;
  }
  return minutesNow >= from && minutesNow < to;
}

// ---- Page context and UTM attribution ----

const UTM_KEYS: UtmKey[] = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content'];

function clean(value: string, max = 150) {
  return value.replace(/[\u0000-\u001f\u007f]+/g, ' ').trim().slice(0, max);
}

function originAndPath(value: string) {
  try {
    const url = new URL(value);
    return url.origin === 'null' ? '' : `${url.origin}${url.pathname}`;
  } catch {
    return '';
  }
}

/** Build the page-context footer. Returns undefined when disabled or when there is nothing to report. */
export function buildPageContext(
  option: boolean | PageContextOptions | undefined,
  env: PageEnvironment | undefined = typeof window === 'undefined'
    ? undefined
    : { href: window.location.href, title: document.title, referrer: document.referrer },
): PageContext | undefined {
  if (!option || !env) return undefined;
  const options: PageContextOptions = option === true ? {} : option;
  const { includeUrl = true, includeTitle = true, includeUtm = true, includeReferrer = false, label = 'Page' } = options;

  const context: PageContext = { utm: {}, text: '' };
  const lines: string[] = [];

  if (includeTitle && env.title.trim()) {
    context.title = clean(env.title);
    lines.push(`${clean(label, 40) || 'Page'}: ${context.title}`);
  }
  if (includeUrl) {
    const url = originAndPath(env.href);
    if (url) {
      context.url = url;
      lines.push(`URL: ${url}`);
    }
  }
  if (includeUtm) {
    try {
      const params = new URL(env.href).searchParams;
      for (const key of UTM_KEYS) {
        const value = params.get(key);
        if (value) context.utm[key] = clean(value, 100);
      }
    } catch {
      // Ignore an unparseable URL.
    }
    const { utm_source, utm_campaign, utm_medium, utm_term, utm_content } = context.utm;
    const source = [utm_source, utm_campaign].filter(Boolean).join(' / ');
    if (source) lines.push(`Source: ${source}`);
    const extra = [
      utm_medium && `medium=${utm_medium}`,
      utm_term && `term=${utm_term}`,
      utm_content && `content=${utm_content}`,
    ].filter(Boolean);
    if (extra.length) lines.push(`UTM: ${extra.join(', ')}`);
  }
  if (includeReferrer) {
    const referrer = originAndPath(env.referrer);
    if (referrer) {
      context.referrer = referrer;
      lines.push(`Referrer: ${referrer}`);
    }
  }

  if (!lines.length) return undefined;
  context.text = `---\n${lines.join('\n')}`;
  return context;
}

// ---- Message and WhatsApp URL ----

export function normalizePhoneNumber(value: string) {
  const number = value.trim().replace(/^\+/, '');
  return /^[1-9]\d{6,14}$/.test(number) ? number : null;
}

export function defaultMessageTemplate(details: MessageDetails) {
  const header = [
    details.name && `Name: ${details.name}`,
    details.subject && `Subject: ${details.subject}`,
  ].filter(Boolean).join('\n');
  const body = header ? `${header}\n\n${details.message}` : details.message;
  return details.page && details.page.text ? `${body}\n\n${details.page.text}` : body;
}

/** Build the chat link: `https://wa.me/<number>?text=...`, or with `deepLink` the app link `whatsapp://send?phone=...`. */
export function createWhatsAppUrl(
  phoneNumber: string,
  details: MessageDetails,
  template: (details: MessageDetails) => string = defaultMessageTemplate,
  deepLink = false,
) {
  const number = normalizePhoneNumber(phoneNumber);
  if (!number) throw new TypeError('Expected an international phone number.');
  const text = encodeURIComponent(template(details));
  return deepLink ? `whatsapp://send?phone=${number}&text=${text}` : `https://wa.me/${number}?text=${text}`;
}

// ---- Default text ----

export const defaultLabels: WhatsAppChatLabels = {
  name: 'Name',
  subject: 'Subject',
  message: 'Message',
  close: 'Close WhatsApp form',
  fillAll: 'Please fill in every field.',
  invalidNumber: 'WhatsApp contact is unavailable: the phone number is invalid.',
  online: 'Online',
  offline: 'Offline',
  offlineMessage: "We're offline right now. Leave a message and we'll reply when we're back.",
  chooseAgent: 'Who would you like to chat with?',
  polish: 'Polish with AI',
  polishing: 'Polishing…',
  undo: 'Undo',
  polished: 'Message polished. Undo is available.',
  polishFailed: "Couldn't polish with AI. Your text is unchanged.",
  routedTo: 'Routed to {name}',
  thinking: 'Checking…',
  instantReplyTitle: 'This might help',
  solved: 'That solved it',
  needHuman: 'Still need a human on WhatsApp',
  resolved: 'Glad that helped!',
  handoffReady: 'Your message is ready.',
  openWhatsApp: 'Open WhatsApp',
  conversation: 'Conversation',
  composer: 'Your message',
  send: 'Send',
  sending: 'Sending…',
  sent: 'Sent',
  delivered: 'Delivered',
  sendFailed: 'Not sent',
  retry: 'Retry',
  continueOnWhatsApp: 'Continue on WhatsApp app',
  endChat: 'End chat',
  you: 'You',
  agent: 'Agent',
};
