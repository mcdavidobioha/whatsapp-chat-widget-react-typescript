/**
 * Standalone build: the same widget without React, for plain HTML, WordPress, Webflow, Shopify and so on.
 * Built to dist/standalone.global.js (IIFE) and exposed as `window.WhatsAppChatWidget`.
 *
 * The DOM, class names and ARIA attributes mirror the React component, and both use the same
 * stylesheet, so the two look and behave the same.
 */
import { WHATSAPP_ICON_PATH } from './core/icon.js';
import { widgetCss } from './core/styles.js';
import { buildSubmission, openWhatsApp, runBeforeHandoff, sendLead } from './core/lead.js';
import type { ShowAfter, WhatsAppAgent, WhatsAppChatLabels, WhatsAppWidgetConfig, WidgetDraft } from './core/types.js';
import {
  buildPageContext, createWhatsAppUrl, defaultLabels, isOpenNow, normalizePhoneNumber,
} from './core/utils.js';

export type { WhatsAppWidgetConfig };

export interface WhatsAppChatWidgetApi {
  /** Create the widget (replacing any existing one). */
  init(config: WhatsAppWidgetConfig): void;
  /** Open the form. */
  open(): void;
  /** Close the form. */
  close(): void;
  /** Open the form if it is closed, close it if it is open. */
  toggle(): void;
  /** Open the form, fill in the fields, and focus the first one that is still empty. */
  openWithDraft(draft: WidgetDraft): void;
  /** Whether the form is currently open. */
  readonly isOpen: boolean;
  /** Remove the widget, its styles and its listeners. */
  destroy(): void;
}

declare global {
  interface Window {
    WhatsAppChatWidget: WhatsAppChatWidgetApi;
  }
}

const STYLE_ID = 'wcr-widget-styles';
const SVG_NS = 'http://www.w3.org/2000/svg';

type Attrs = Record<string, string | boolean | undefined>;

function h<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  attrs: Attrs = {},
  ...children: (Node | string | null)[]
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  for (const key in attrs) {
    const value = attrs[key];
    if (value !== undefined && value !== false) node.setAttribute(key, value === true ? '' : value);
  }
  for (const child of children) if (child !== null) node.append(child);
  return node;
}

const rm = (node: Element | null | undefined) => { if (node) node.remove(); };

function icon() {
  const svg = document.createElementNS(SVG_NS, 'svg');
  for (const [k, v] of Object.entries({
    class: 'wcr-icon', viewBox: '0 0 24 24', width: '24', height: '24', fill: 'currentColor', 'aria-hidden': 'true', focusable: 'false',
  })) svg.setAttribute(k, v);
  const path = document.createElementNS(SVG_NS, 'path');
  path.setAttribute('d', WHATSAPP_ICON_PATH);
  svg.append(path);
  return svg;
}

function initials(name: string) {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0].toUpperCase()).join('');
}

let counter = 0;
let current: { open(): void; close(): void; toggle(): void; openWithDraft(draft: WidgetDraft): void; isOpen(): boolean; destroy(): void } | undefined;

function createWidget(config: WhatsAppWidgetConfig) {
  const id = `wcr-${++counter}`;
  const text: WhatsAppChatLabels = { ...defaultLabels, ...config.labels };
  const agentList = config.agents || [];
  const fields = config.fields || {};
  const showName = fields.name !== false;
  const showSubject = fields.subject !== false;
  const hasHours = Boolean(config.businessHours) || agentList.some((agent) => agent.businessHours);
  const shape = config.variant || 'pill';
  const launcherText = config.buttonLabel || 'Chat on WhatsApp';
  const numberOf = (agent?: WhatsAppAgent) => (agent && agent.phoneNumber) || config.phoneNumber || '';

  let open = false;
  let chosenId: string | undefined;
  let now = new Date();
  let mounted = false;
  let revealed = false;
  const cleanups: (() => void)[] = [];

  const hoursFor = (agent?: WhatsAppAgent) => (agent && agent.businessHours) || config.businessHours;
  const statusOf = (agent?: WhatsAppAgent): boolean | undefined => {
    const hours = hoursFor(agent);
    return hours ? isOpenNow(hours, now) : undefined;
  };
  const selectedAgent = () =>
    agentList.find((agent) => agent.id === chosenId)
    || agentList.find((agent) => statusOf(agent) !== false)
    || agentList[0];

  // ---- Elements (same structure as the React component) ----
  const status = (online: boolean | undefined) =>
    online === undefined
      ? null
      : h('span', { class: 'wcr-status', 'data-online': String(online) },
        h('span', { class: 'wcr-status-dot', 'aria-hidden': 'true' }),
        online ? text.online : text.offline);

  const headerText = h('div', { class: 'wcr-header-text' }, h('h2', { id: `${id}-title` }, config.title || 'Contact us'));
  const closeButton = h('button', { type: 'button', class: 'wcr-close', 'aria-label': text.close }, '×');
  const hint = h('p', { class: 'wcr-hint', id: `${id}-hint` },
    config.hint || 'Prepare a draft here, then review and send it in WhatsApp.');
  const form = h('form', { class: 'wcr-form', 'aria-describedby': `${id}-hint` });
  const formView = h('div', {}, hint, form);
  const body = h('div', { class: 'wcr-body' }, formView);
  const panel = h('section', { class: 'wcr-panel', id: `${id}-panel`, 'aria-labelledby': `${id}-title`, hidden: true },
    h('div', { class: 'wcr-header' }, headerText, closeButton), body);

  const field = (name: string, label: string, max: number, control: 'input' | 'textarea') => {
    const input = control === 'input'
      ? h('input', { id: `${id}-${name}`, name, ...(name === 'name' ? { autocomplete: 'name' } : {}), maxlength: String(max), required: true })
      : h('textarea', { id: `${id}-${name}`, name, rows: '3', maxlength: String(max), required: true });
    return { label: h('label', { for: `${id}-${name}` }, label, input), input };
  };
  const nameField = showName ? field('name', text.name, 120, 'input') : null;
  const subjectField = showSubject ? field('subject', text.subject, 180, 'input') : null;
  const messageField = field('message', text.message, 1000, 'textarea');
  (messageField.input as HTMLTextAreaElement).defaultValue = config.defaultMessage || '';
  const submit = h('button', { class: 'wcr-primary', type: 'submit' }, config.submitLabel || 'Open in WhatsApp');
  const firstInput = (nameField || subjectField || messageField).input;

  let picker: HTMLFieldSetElement | null = null;
  const agentNodes = new Map<string, { radio: HTMLInputElement; label: HTMLElement }>();
  if (agentList.length > 1) {
    picker = h('fieldset', { class: 'wcr-agents' }, h('legend', {}, text.chooseAgent));
    for (const agent of agentList) {
      const radio = h('input', { type: 'radio', name: `${id}-agent`, value: agent.id });
      radio.addEventListener('change', () => { chosenId = agent.id; refresh(); });
      const avatar = agent.avatar
        ? h('img', { class: 'wcr-avatar', src: agent.avatar, alt: '', width: '36', height: '36' })
        : h('span', { class: 'wcr-avatar', 'aria-hidden': 'true' }, initials(agent.name));
      const label = h('label', { class: 'wcr-agent' }, radio, avatar,
        h('span', { class: 'wcr-agent-text' },
          h('span', { class: 'wcr-agent-name' }, agent.name),
          agent.role ? h('span', { class: 'wcr-agent-role' }, agent.role) : null));
      agentNodes.set(agent.id, { radio, label });
      picker.append(label);
    }
  }

  let readyLink: HTMLElement | null = null;
  let pendingDraft: WidgetDraft | undefined;
  let errorNote: HTMLElement | null = null;
  let invalidNote: HTMLElement | null = null;
  let offlineNote: HTMLElement | null = null;

  form.append(...[picker, nameField && nameField.label, subjectField && subjectField.label, messageField.label, submit].filter(Boolean) as Node[]);

  const greeting = config.greeting ? h('p', { class: 'wcr-greeting' }, config.greeting) : null;
  const dot = config.showNotificationDot ? h('span', { class: 'wcr-dot', 'aria-hidden': 'true' }) : null;
  const launcher = h('button', {
    class: 'wcr-primary wcr-launcher', 'data-variant': shape, type: 'button',
    'aria-expanded': 'false', 'aria-controls': `${id}-panel`,
  }, icon(), shape === 'icon' ? h('span', { class: 'wcr-sr-only' }, launcherText) : launcherText, dot);

  const root = h('div', {
    class: 'wcr-widget', 'data-position': config.position || 'bottom-right', 'data-size': config.size || 'md',
    'data-theme': config.theme || 'green', dir: config.dir && config.dir !== 'auto' ? config.dir : undefined,
  }, panel, greeting, launcher);
  if (config.accentColor) root.style.setProperty('--wcr-accent', config.accentColor);
  const offset = config.offset || {};
  if (offset.x !== undefined) root.style.setProperty('--wcr-x', `${offset.x}px`);
  if (offset.y !== undefined) root.style.setProperty('--wcr-y', `${offset.y}px`);
  if (config.zIndex !== undefined) root.style.zIndex = String(config.zIndex);

  // ---- State -> DOM ----
  const place = (node: HTMLElement | null, create: (() => HTMLElement) | null, before: Node | null) => {
    if (node && !create) { node.remove(); return null; }
    if (!node && create) { const made = create(); form.insertBefore(made, before); return made; }
    return node;
  };

  function refresh() {
    const selected = selectedAgent();
    const online = statusOf(selected);
    const closed = online === false;
    const hours = hoursFor(selected);
    const number = numberOf(selected);
    const valid = normalizePhoneNumber(number) !== null;

    rm(headerText.querySelector('.wcr-status'));
    if (agentList.length <= 1) { const s = status(online); if (s) headerText.append(s); }

    rm(offlineNote);
    offlineNote = null;
    if (closed) {
      offlineNote = h('p', { class: 'wcr-offline', role: 'status' }, (hours && hours.offlineMessage) || text.offlineMessage);
      hint.after(offlineNote);
    }

    for (const agent of agentList) {
      const node = agentNodes.get(agent.id);
      if (!node) continue;
      node.radio.checked = !!selected && agent.id === selected.id;
      rm(node.label.querySelector('.wcr-status'));
      const s = status(statusOf(agent));
      if (s) node.label.append(s);
    }

    invalidNote = place(invalidNote, valid ? null : () => h('p', { class: 'wcr-error', role: 'status' }, text.invalidNumber), errorNote || submit);
    submit.disabled = !valid || (closed && !!hours && hours.allowOfflineMessages === false);
  }

  function setError(message: string) {
    rm(errorNote);
    errorNote = null;
    if (message) { errorNote = h('p', { class: 'wcr-error', role: 'alert' }, message); form.insertBefore(errorNote, submit); }
  }

  function setOpen(next: boolean, returnFocus = false) {
    if (next === open) return;
    open = next;
    panel.hidden = !open;
    launcher.setAttribute('aria-expanded', String(open));
    if (greeting) { if (open) greeting.remove(); else panel.after(greeting); }
    if (open) { rm(dot); firstInput.focus(); }
    else if (returnFocus) launcher.focus();
    const callback = open ? config.onOpen : config.onClose;
    if (callback) callback();
  }

  closeButton.addEventListener('click', () => setOpen(false, true));
  launcher.addEventListener('click', () => setOpen(!open));
  root.addEventListener('keydown', (event) => {
    if (open && event.key === 'Escape') { event.stopPropagation(); setOpen(false, true); }
  });

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const value = (input: HTMLElement) => (input as HTMLInputElement).value.trim();
    const details = {
      name: nameField ? value(nameField.input) : '',
      subject: subjectField ? value(subjectField.input) : '',
      message: value(messageField.input),
    };
    if ((nameField && !details.name) || (subjectField && !details.subject) || !details.message) {
      setError(text.fillAll);
      return;
    }
    const selected = selectedAgent();
    const closed = statusOf(selected) === false;
    const number = numberOf(selected);
    const hours = hoursFor(selected);
    if (normalizePhoneNumber(number) === null || (closed && !!hours && hours.allowOfflineMessages === false)) return;

    const page = buildPageContext(config.includePageContext);
    const full = page ? { ...details, page } : details;
    setError('');
    deliver(full, selected, number);
  });

  /** Webhook, callbacks, then WhatsApp. With no async callback this runs synchronously, so popup blockers stay quiet. */
  async function deliver(full: Parameters<typeof buildSubmission>[0], agent: WhatsAppAgent | undefined, number: string) {
    const submission = buildSubmission(full, agent);
    if (config.onSubmit) config.onSubmit(full, agent);
    if (config.onSend) config.onSend(full, agent);
    if (config.webhookUrl) sendLead(config.webhookUrl, submission);
    if (config.onBeforeHandoff) await runBeforeHandoff(config.onBeforeHandoff, submission);
    const url = createWhatsAppUrl(number, full, config.messageTemplate, config.deepLink);
    if (!openWhatsApp(url)) {
      // The browser wants a fresh click after a slow async step: offer a link instead of a blocked popup.
      rm(readyLink);
      readyLink = h('a', { class: 'wcr-primary wcr-link-button', href: url, target: '_blank', rel: 'noopener noreferrer' }, text.openWhatsApp);
      readyLink.addEventListener('click', () => rm(readyLink));
      form.append(readyLink);
    }
  }

  /** Fill the form from a draft, then focus the first field that is still empty. */
  function applyDraft(draft: WidgetDraft) {
    const entries: [HTMLInputElement | HTMLTextAreaElement | null, string | undefined][] = [
      [nameField ? (nameField.input as HTMLInputElement) : null, draft.name],
      [subjectField ? (subjectField.input as HTMLInputElement) : null, draft.subject],
      [messageField.input as HTMLTextAreaElement, draft.message],
    ];
    for (const [input, value] of entries) if (input && value !== undefined) input.value = value;
    if (draft.agentId && agentList.some((agent) => agent.id === draft.agentId)) { chosenId = draft.agentId; refresh(); }
    const target = entries.map(([input]) => input).find((input) => input && !input.value) || messageField.input;
    target.focus();
  }

  // ---- Mount ----
  let host: HTMLElement | undefined;
  function mount() {
    if (mounted) return;
    mounted = true;
    if (config.shadowDom === false) {
      if (!document.getElementById(STYLE_ID)) document.head.append(h('style', { id: STYLE_ID }, widgetCss));
      document.body.append(root);
    } else {
      host = h('div', { id: id, 'data-wcr-host': '' });
      const shadow = host.attachShadow({ mode: 'open' });
      shadow.append(h('style', {}, widgetCss), root);
      document.body.append(host);
    }
    refresh();
    if (config.defaultOpen) {
      // Like the React component: start open without firing onOpen.
      open = true;
      panel.hidden = false;
      launcher.setAttribute('aria-expanded', 'true');
      rm(greeting);
      rm(dot);
      firstInput.focus();
    }
    if (pendingDraft) { setOpen(true); applyDraft(pendingDraft); pendingDraft = undefined; }
    if (hasHours) {
      const timer = window.setInterval(() => { now = new Date(); refresh(); }, 60_000);
      cleanups.push(() => window.clearInterval(timer));
    }
  }

  // showAfter: wait for a delay and/or scroll depth, then mount.
  const rule: ShowAfter = typeof config.showAfter === 'number' ? { ms: config.showAfter } : config.showAfter || {};
  const ms = rule.ms || 0;
  const scroll = rule.scrollPercent || 0;
  if (ms <= 0 && scroll <= 0) {
    revealed = true;
    mount();
  } else {
    let timeDone = ms <= 0;
    let scrollDone = scroll <= 0;
    const check = () => { if (timeDone && scrollDone && !revealed) { revealed = true; mount(); } };
    if (ms > 0) {
      const timer = window.setTimeout(() => { timeDone = true; check(); }, ms);
      cleanups.push(() => window.clearTimeout(timer));
    }
    if (scroll > 0) {
      const onScroll = () => {
        const max = document.documentElement.scrollHeight - window.innerHeight;
        if ((max <= 0 ? 100 : (window.scrollY / max) * 100) >= scroll) { scrollDone = true; check(); }
      };
      window.addEventListener('scroll', onScroll, { passive: true });
      cleanups.push(() => window.removeEventListener('scroll', onScroll));
      onScroll();
    }
  }

  return {
    open: () => { if (revealed) setOpen(true); },
    close: () => setOpen(false),
    toggle: () => { if (revealed) setOpen(!open); },
    isOpen: () => open,
    openWithDraft(draft: WidgetDraft) {
      if (!revealed) { pendingDraft = draft; return; }
      setOpen(true);
      applyDraft(draft);
    },
    destroy() {
      for (const cleanup of cleanups) cleanup();
      (host || root).remove();
      if (!host) rm(document.getElementById(STYLE_ID));
    },
  };
}

const api: WhatsAppChatWidgetApi = {
  init(config) {
    if (current) current.destroy();
    current = createWidget(config);
  },
  open: () => current && current.open(),
  close: () => current && current.close(),
  toggle: () => current && current.toggle(),
  openWithDraft: (draft) => current && current.openWithDraft(draft),
  get isOpen() { return !!current && current.isOpen(); },
  destroy() {
    if (current) current.destroy();
    current = undefined;
  },
};

// ---- data-* auto-initialisation ----

const ALIASES: Record<string, keyof WhatsAppWidgetConfig> = {
  phone: 'phoneNumber', accountName: 'title', welcomeMessage: 'hint', includeContext: 'includePageContext',
};
const NUMBERS = new Set(['zIndex', 'showAfter']);
const BOOLEANS = new Set(['showNotificationDot', 'defaultOpen', 'deepLink', 'shadowDom', 'includePageContext']);

/** Read widget options from a `<script>` tag's `data-*` attributes (and an optional `data-config` JSON object). */
export function readScriptConfig(script: HTMLElement): WhatsAppWidgetConfig {
  let config: Record<string, unknown> = {};
  const json = script.dataset.config;
  if (json) {
    try { config = JSON.parse(json); } catch { console.warn('[whatsapp-chat-widget-react] data-config is not valid JSON.'); }
  }
  for (const [name, raw] of Object.entries(script.dataset)) {
    if (name === 'config' || raw === undefined) continue;
    const key = ALIASES[name] || name;
    let value: unknown = raw;
    if (/^\s*[{[]/.test(raw)) {
      try { value = JSON.parse(raw); } catch { console.warn(`[whatsapp-chat-widget-react] data-${name} is not valid JSON.`); continue; }
    } else if (BOOLEANS.has(key) && /^(true|false)$/.test(raw)) value = raw === 'true';
    else if (NUMBERS.has(key) && /^\d+$/.test(raw)) value = Number(raw);
    config[key] = value;
  }
  return config as WhatsAppWidgetConfig;
}

if (typeof window !== 'undefined') {
  window.WhatsAppChatWidget = api;
  const script = document.currentScript as HTMLScriptElement | null;
  const auto = () => {
    const tag = script && (script.dataset.phone || script.dataset.config)
      ? script
      : document.querySelector<HTMLScriptElement>('script[data-phone],script[data-config]');
    if (tag) api.init(readScriptConfig(tag));
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', auto, { once: true });
  else auto();
}
