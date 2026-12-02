import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render } from '@testing-library/react';
import axe from 'axe-core';
import { WhatsAppChat } from '../src/index.js';
import type { WhatsAppWidgetConfig } from '../src/core/types.js';

type Api = {
  init(c: WhatsAppWidgetConfig): void; open(): void; close(): void; destroy(): void;
  createOpenAICompatibleAI(o: { endpoint: string; model: string; enableRouting?: boolean }): { polishMessage?: unknown };
  toggle(): void; openWithDraft(d: { name?: string; subject?: string; message?: string; agentId?: string }): void; readonly isOpen: boolean;
};
const api = () => (window as unknown as { WhatsAppChatWidget: Api }).WhatsAppChatWidget;

/** Load a fresh copy of the standalone script, as a browser would when the <script> tag runs. */
async function loadScript(attrs: Record<string, string> = {}) {
  vi.resetModules();
  document.querySelectorAll('script[data-test-script]').forEach((node) => node.remove());
  if (Object.keys(attrs).length) {
    const tag = document.createElement('script');
    tag.setAttribute('data-test-script', '');
    for (const [key, value] of Object.entries(attrs)) tag.setAttribute(key, value);
    document.head.append(tag);
  }
  await import('../src/standalone.js');
}

const host = () => document.querySelector<HTMLElement>('[data-wcr-host]');
const widget = (): HTMLElement => (host()?.shadowRoot ?? document).querySelector('.wcr-widget')!;
const $ = <T extends Element = HTMLElement>(selector: string) => widget().querySelector<T>(selector)!;
const phone = '+12025550123';
const always = (open: boolean) => ({
  timezone: 'UTC',
  schedule: open ? Object.fromEntries(['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'].map((d) => [d, ['00:00', '24:00'] as [string, string]])) : {},
});
const team = [
  { id: 'sales', name: 'Ada Obi', role: 'Sales', phoneNumber: '+2348011111111' },
  { id: 'support', name: 'Tunde Bello', role: 'Support', phoneNumber: '+2348022222222' },
];

function type(selector: string, value: string) {
  const input = $<HTMLInputElement>(selector);
  input.value = value;
}
function submitForm(details = { name: 'Ada', subject: 'Hi', message: 'Hello' }) {
  type('input[name=name]', details.name);
  type('input[name=subject]', details.subject);
  type('textarea[name=message]', details.message);
  $('form').dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }));
}

beforeEach(async () => {
  await loadScript();
});
afterEach(() => {
  api()?.destroy();
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  document.querySelectorAll('script[data-test-script]').forEach((node) => node.remove());
  document.head.querySelectorAll('#wcr-widget-styles').forEach((node) => node.remove());
  window.history.pushState({}, '', '/');
});

describe('data-* auto-initialisation', () => {
  it('starts from the script tag attributes', async () => {
    await loadScript({
      'data-phone': phone, 'data-account-name': 'Acme support', 'data-welcome-message': 'We usually reply in minutes.',
      'data-theme': 'dark', 'data-position': 'bottom-left', 'data-show-notification-dot': 'true', 'data-greeting': 'Hi there',
    });
    expect(host()).not.toBeNull();
    const root = widget();
    expect(root.getAttribute('data-theme')).toBe('dark');
    expect(root.getAttribute('data-position')).toBe('bottom-left');
    expect($('h2').textContent).toBe('Acme support');
    expect($('.wcr-hint').textContent).toBe('We usually reply in minutes.');
    expect($('.wcr-greeting').textContent).toBe('Hi there');
    expect($('.wcr-launcher .wcr-dot')).not.toBeNull();
  });

  it('reads JSON from data-config, data-agents and data-business-hours, and data-* wins over data-config', async () => {
    await loadScript({
      'data-config': JSON.stringify({ title: 'From config', theme: 'brand', shadowDom: false }),
      'data-title': 'From attribute',
      'data-agents': JSON.stringify(team),
      'data-business-hours': JSON.stringify(always(true)),
      'data-include-context': 'true',
      'data-show-after': '0',
    });
    expect(host()).toBeNull(); // shadowDom false
    expect($('h2').textContent).toBe('From attribute');
    expect(widget().getAttribute('data-theme')).toBe('brand');
    expect(widget().querySelectorAll('input[type=radio]')).toHaveLength(2);
  });

  it('does nothing without data-phone or data-config', async () => {
    await loadScript({ 'data-theme': 'dark' });
    expect(host()).toBeNull();
    expect(document.querySelector('.wcr-widget')).toBeNull();
  });
});

describe('window.WhatsAppChatWidget', () => {
  it('exposes init, open, close and destroy', () => {
    expect(Object.keys(api()).sort()).toEqual(['close', 'createOpenAICompatibleAI', 'destroy', 'init', 'isOpen', 'open', 'openWithDraft', 'toggle']);
  });

  it('opens and closes with callbacks', () => {
    const onOpen = vi.fn();
    const onClose = vi.fn();
    api().init({ phoneNumber: phone, onOpen, onClose });
    expect($('.wcr-panel').hidden).toBe(true);
    api().open();
    expect($('.wcr-panel').hidden).toBe(false);
    expect($('.wcr-launcher').getAttribute('aria-expanded')).toBe('true');
    expect(onOpen).toHaveBeenCalledTimes(1);
    api().close();
    expect($('.wcr-panel').hidden).toBe(true);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('replaces an existing widget when init is called again', () => {
    api().init({ phoneNumber: phone, title: 'One' });
    api().init({ phoneNumber: phone, title: 'Two' });
    expect(document.querySelectorAll('[data-wcr-host]')).toHaveLength(1);
    expect($('h2').textContent).toBe('Two');
  });

  it('renders inside a shadow root by default, and can opt out', () => {
    api().init({ phoneNumber: phone });
    expect(host()!.shadowRoot!.querySelector('style')).not.toBeNull();
    expect(document.querySelector('.wcr-widget')).toBeNull();
    expect(document.getElementById('wcr-widget-styles')).toBeNull();
    api().init({ phoneNumber: phone, shadowDom: false });
    expect(host()).toBeNull();
    expect(document.querySelector('.wcr-widget')).not.toBeNull();
    expect(document.querySelectorAll('#wcr-widget-styles')).toHaveLength(1);
  });

  it('sends the draft to wa.me and reports the details', () => {
    const open = vi.spyOn(window, 'open').mockReturnValue(null);
    const onSubmit = vi.fn();
    api().init({ phoneNumber: phone, onSubmit });
    api().open();
    submitForm();
    expect(onSubmit).toHaveBeenCalledWith({ name: 'Ada', subject: 'Hi', message: 'Hello' }, undefined);
    const url = new URL(String(open.mock.calls[0][0]));
    expect(url.origin + url.pathname).toBe('https://wa.me/12025550123');
    expect(url.searchParams.get('text')).toBe('Name: Ada\nSubject: Hi\n\nHello');
    expect(open.mock.calls[0][1]).toBe('_blank');
  });

  it('shows an error and does not open WhatsApp when a field is empty', () => {
    const open = vi.spyOn(window, 'open').mockReturnValue(null);
    api().init({ phoneNumber: phone });
    api().open();
    submitForm({ name: '', subject: 'Hi', message: 'Hello' });
    expect($('[role=alert]').textContent).toBe('Please fill in every field.');
    expect(open).not.toHaveBeenCalled();
  });

  it('supports the app deep link', () => {
    const open = vi.spyOn(window, 'open').mockReturnValue(null);
    api().init({ phoneNumber: phone, deepLink: true, fields: { name: false, subject: false } });
    api().open();
    type('textarea[name=message]', 'Hi');
    $('form').dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }));
    expect(String(open.mock.calls[0][0])).toBe('whatsapp://send?phone=12025550123&text=Hi');
  });
});

describe('toggle, isOpen and openWithDraft', () => {
  it('toggles and reports isOpen, including visitor clicks', () => {
    api().init({ phoneNumber: phone });
    expect(api().isOpen).toBe(false);
    api().toggle();
    expect(api().isOpen).toBe(true);
    api().toggle();
    expect(api().isOpen).toBe(false);
    $('.wcr-launcher').click();
    expect(api().isOpen).toBe(true);
  });

  it('isOpen is false with no widget', () => {
    api().destroy();
    expect(api().isOpen).toBe(false);
  });

  it('fills the form, selects the agent and focuses the first empty field', () => {
    api().init({ agents: team, shadowDom: false });
    api().openWithDraft({ message: 'I want the Pro plan', subject: 'Pro plan', agentId: 'support' });
    expect(api().isOpen).toBe(true);
    expect($<HTMLTextAreaElement>('textarea[name=message]').value).toBe('I want the Pro plan');
    expect($<HTMLInputElement>('input[name=subject]').value).toBe('Pro plan');
    expect(document.activeElement).toBe($('input[name=name]'));
    expect(widget().querySelectorAll<HTMLInputElement>('input[type=radio]')[1].checked).toBe(true);
  });

  it('focuses the message when the other fields are filled', () => {
    api().init({ phoneNumber: phone, shadowDom: false });
    api().openWithDraft({ name: 'Ada', subject: 'Hi' });
    expect(document.activeElement).toBe($('textarea[name=message]'));
  });

  it('applies a draft requested before the widget is shown (showAfter)', () => {
    vi.useFakeTimers();
    api().init({ phoneNumber: phone, showAfter: 1000, shadowDom: false });
    api().openWithDraft({ message: 'queued' });
    expect(host()).toBeNull();
    vi.advanceTimersByTime(1000);
    expect($<HTMLTextAreaElement>('textarea[name=message]').value).toBe('queued');
    expect(api().isOpen).toBe(true);
  });
});

describe('lead webhook and onBeforeHandoff', () => {
  it('fires the beacon with the payload and opens WhatsApp synchronously', async () => {
    const open = vi.spyOn(window, 'open').mockReturnValue(null);
    const beacon = vi.fn((_u: string, _b: Blob) => true);
    vi.stubGlobal('navigator', Object.assign(Object.create(navigator), { sendBeacon: beacon }));
    api().init({ agents: team, webhookUrl: 'https://hooks.example/l', includePageContext: true });
    api().open();
    submitForm();
    expect(open).toHaveBeenCalledTimes(1);
    const body = JSON.parse(await beacon.mock.calls[0][1].text());
    expect(body).toMatchObject({ name: 'Ada', message: 'Hello', selectedAgent: { id: 'sales' }, timestamp: expect.any(Number) });
    expect(JSON.stringify(body)).not.toContain('+234');
    vi.unstubAllGlobals();
  });

  it('never blocks when the webhook fails, waits (briefly) for onBeforeHandoff, and offers a link without click activation', async () => {
    vi.useFakeTimers();
    const open = vi.spyOn(window, 'open').mockReturnValue(null);
    vi.stubGlobal('fetch', vi.fn(() => Promise.reject(new Error('down'))));
    vi.stubGlobal('navigator', Object.assign(Object.create(navigator), { sendBeacon: () => { throw new Error('x'); } }));
    api().init({ phoneNumber: phone, webhookUrl: 'https://hooks.example/l', onBeforeHandoff: () => new Promise<void>(() => undefined) });
    api().open();
    submitForm();
    expect(open).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1500);
    expect(open).toHaveBeenCalledTimes(1);

    api().destroy();
    vi.stubGlobal('navigator', Object.assign(Object.create(navigator), { userActivation: { isActive: false } }));
    api().init({ phoneNumber: phone, shadowDom: false, onBeforeHandoff: async () => undefined });
    api().open();
    submitForm();
    await vi.advanceTimersByTimeAsync(0);
    expect($<HTMLAnchorElement>('a.wcr-link-button').getAttribute('href')).toContain('https://wa.me/12025550123');
    vi.unstubAllGlobals();
  });
});

describe('AI in the script build', () => {
  const settle = () => act(async () => { await Promise.resolve(); await Promise.resolve(); });

  it('shows "Polish with AI" from 10 characters, polishes, and Undo restores', async () => {
    const polishMessage = vi.fn(async () => 'A much clearer message.');
    api().init({ phoneNumber: phone, shadowDom: false, ai: { polishMessage } });
    api().open();
    expect(widget().querySelector('.wcr-toolbar')).toBeNull();
    const box = $<HTMLTextAreaElement>('textarea[name=message]');
    box.value = 'short';
    box.dispatchEvent(new Event('input', { bubbles: true }));
    expect(widget().querySelector('.wcr-toolbar')).toBeNull();
    box.value = 'quick draft here';
    box.dispatchEvent(new Event('input', { bubbles: true }));
    const button = $<HTMLButtonElement>('.wcr-toolbar .wcr-tool');
    expect(button.textContent).toBe('Polish with AI');
    button.click();
    expect($<HTMLButtonElement>('.wcr-toolbar .wcr-tool').textContent).toBe('Polishing…');
    await settle();
    expect(box.value).toBe('A much clearer message.');
    expect(polishMessage).toHaveBeenCalledWith('quick draft here', expect.objectContaining({ utm: expect.anything() }));
    [...widget().querySelectorAll<HTMLButtonElement>('.wcr-tool')].find((b) => b.textContent === 'Undo')!.click();
    expect(box.value).toBe('quick draft here');
  });

  it('keeps the text and says so when polishing fails', async () => {
    api().init({ phoneNumber: phone, shadowDom: false, defaultMessage: 'a long enough draft', ai: { polishMessage: async () => { throw new Error('x'); } } });
    api().open();
    $<HTMLButtonElement>('.wcr-toolbar .wcr-tool').click();
    await settle();
    expect($('.wcr-toolbar [role=alert]').textContent).toContain("Couldn't polish with AI");
    expect($<HTMLTextAreaElement>('textarea[name=message]').value).toBe('a long enough draft');
  });

  it('routes to the suggested agent and sends the refined message', async () => {
    const open = vi.spyOn(window, 'open').mockReturnValue(null);
    const routeAndTriage = vi.fn(async () => ({ suggestedAgentId: 'support', refinedMessage: 'Refined' }));
    api().init({ agents: team, shadowDom: false, ai: { routeAndTriage } });
    api().open();
    submitForm();
    expect($<HTMLButtonElement>('button[type=submit]').textContent).toBe('Checking…');
    await settle();
    expect(routeAndTriage).toHaveBeenCalledWith({
      name: 'Ada', subject: 'Hi', message: 'Hello',
      agents: [{ id: 'sales', name: 'Ada Obi', role: 'Sales' }, { id: 'support', name: 'Tunde Bello', role: 'Support' }],
    });
    expect(new URL(String(open.mock.calls[0][0])).pathname).toBe('/2348022222222');
    expect(new URL(String(open.mock.calls[0][0])).searchParams.get('text')).toContain('Refined');
    expect($('.wcr-routed').textContent).toBe('Routed to Tunde Bello');
  });

  it('shows an instant reply; "That solved it" sends nothing, "Still need a human" continues', async () => {
    const open = vi.spyOn(window, 'open').mockReturnValue(null);
    const onDeflection = vi.fn();
    api().init({ phoneNumber: phone, shadowDom: false, onDeflection, ai: { routeAndTriage: async () => ({ instantReply: 'We open at 9.' }) } });
    api().open();
    submitForm();
    await settle();
    expect($('.wcr-instant-reply').textContent).toBe('We open at 9.');
    expect($('form').parentElement!.hidden).toBe(true);
    [...widget().querySelectorAll<HTMLButtonElement>('.wcr-instant button')].find((b) => b.textContent === 'That solved it')!.click();
    expect(widget().textContent).toContain('Glad that helped!');
    expect(open).not.toHaveBeenCalled();
    expect(onDeflection).toHaveBeenCalledWith(expect.objectContaining({ resolved: true }));

    api().init({ phoneNumber: phone, shadowDom: false, ai: { routeAndTriage: async () => ({ instantReply: 'Try the FAQ.' }) } });
    api().open();
    submitForm();
    await settle();
    [...widget().querySelectorAll<HTMLButtonElement>('.wcr-instant button')].find((b) => b.textContent === 'Still need a human on WhatsApp')!.click();
    await settle();
    expect(open).toHaveBeenCalledTimes(1);
    expect($('form').parentElement!.hidden).toBe(false);
  });

  it('still sends when routing throws', async () => {
    const open = vi.spyOn(window, 'open').mockReturnValue(null);
    api().init({ phoneNumber: phone, shadowDom: false, ai: { routeAndTriage: async () => { throw new Error('down'); } } });
    api().open();
    submitForm();
    await settle();
    expect(open).toHaveBeenCalledTimes(1);
  });

  it('exposes createOpenAICompatibleAI on the global', () => {
    expect(api().createOpenAICompatibleAI({ endpoint: '/x', model: 'm' }).polishMessage).toBeTypeOf('function');
  });
});

describe('multi-agent selection', () => {
  it('routes the chat to the selected agent', () => {
    const open = vi.spyOn(window, 'open').mockReturnValue(null);
    const onSubmit = vi.fn();
    api().init({ agents: team, onSubmit });
    api().open();
    const radios = widget().querySelectorAll<HTMLInputElement>('input[type=radio]');
    expect(radios).toHaveLength(2);
    expect(radios[0].checked).toBe(true);
    submitForm();
    expect(new URL(String(open.mock.calls[0][0])).pathname).toBe('/2348011111111');
    radios[1].checked = true;
    radios[1].dispatchEvent(new Event('change', { bubbles: true }));
    expect(radios[1].checked).toBe(true);
    submitForm();
    expect(new URL(String(open.mock.calls[1][0])).pathname).toBe('/2348022222222');
    expect(onSubmit.mock.calls[1][1]).toMatchObject({ id: 'support' });
  });

  it('shows no picker for one agent and uses their number', () => {
    const open = vi.spyOn(window, 'open').mockReturnValue(null);
    api().init({ agents: [team[1]] });
    api().open();
    expect(widget().querySelector('input[type=radio]')).toBeNull();
    submitForm();
    expect(new URL(String(open.mock.calls[0][0])).pathname).toBe('/2348022222222');
  });

  it('preselects the first agent who is online and shows each status', () => {
    api().init({
      agents: [
        { ...team[0], businessHours: always(false) },
        { ...team[1], businessHours: always(true) },
      ],
    });
    const radios = widget().querySelectorAll<HTMLInputElement>('input[type=radio]');
    expect(radios[1].checked).toBe(true);
    const labels = [...widget().querySelectorAll('.wcr-agent')].map((node) => node.textContent);
    expect(labels[0]).toContain('Offline');
    expect(labels[1]).toContain('Online');
  });
});

describe('keyboard and focus', () => {
  it('focuses the first field on open, closes on Escape and returns focus to the launcher', () => {
    api().init({ phoneNumber: phone, shadowDom: false });
    api().open();
    expect(document.activeElement).toBe($('input[name=name]'));
    $('input[name=name]').dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    expect($('.wcr-panel').hidden).toBe(true);
    expect(document.activeElement).toBe($('.wcr-launcher'));
  });
});

describe('business hours, page context and delays', () => {
  const monday10am = new Date('2026-03-02T10:00:00Z');

  it('shows the offline notice and can block sending, and updates as time passes', () => {
    vi.useFakeTimers({ now: new Date('2026-03-02T08:59:30Z') });
    api().init({
      phoneNumber: phone,
      businessHours: { timezone: 'UTC', schedule: { mon: ['09:00', '17:00'] }, offlineMessage: 'Back at 9', allowOfflineMessages: false },
    });
    api().open();
    expect($('.wcr-status').textContent).toBe('Offline');
    expect($('.wcr-offline').textContent).toBe('Back at 9');
    expect($<HTMLButtonElement>('button[type=submit]').disabled).toBe(true);
    act(() => { vi.advanceTimersByTime(60_000); });
    expect($('.wcr-status').textContent).toBe('Online');
    expect(widget().querySelector('.wcr-offline')).toBeNull();
    expect($<HTMLButtonElement>('button[type=submit]').disabled).toBe(false);
  });

  it('appends page context with UTM values and never the query token', () => {
    vi.useFakeTimers({ now: monday10am });
    const open = vi.spyOn(window, 'open').mockReturnValue(null);
    window.history.pushState({}, '', '/pricing?utm_source=ads&utm_campaign=spring&token=secret');
    document.title = 'Pricing';
    api().init({ phoneNumber: phone, includePageContext: true });
    api().open();
    submitForm();
    const text = new URL(String(open.mock.calls[0][0])).searchParams.get('text')!;
    expect(text).toContain('---\nPage: Pricing\nURL: http://localhost:3000/pricing\nSource: ads / spring');
    expect(text).not.toContain('secret');
  });

  it('waits for showAfter before mounting', () => {
    vi.useFakeTimers();
    api().init({ phoneNumber: phone, showAfter: 3000 });
    expect(host()).toBeNull();
    vi.advanceTimersByTime(3000);
    expect(host()).not.toBeNull();
  });

  it('waits for scroll depth', () => {
    Object.defineProperty(document.documentElement, 'scrollHeight', { configurable: true, value: 2000 });
    Object.defineProperty(window, 'innerHeight', { configurable: true, value: 1000 });
    Object.defineProperty(window, 'scrollY', { configurable: true, writable: true, value: 0 });
    api().init({ phoneNumber: phone, showAfter: { scrollPercent: 50 } });
    expect(host()).toBeNull();
    (window as { scrollY: number }).scrollY = 600;
    window.dispatchEvent(new Event('scroll'));
    expect(host()).not.toBeNull();
  });
});

describe('destroy', () => {
  it('removes the widget, its styles and all of its own timers', () => {
    vi.useFakeTimers();
    // jsdom leaves one timer behind for every widget it mounts, so compare against a widget that starts none of its own.
    const leftover = (config: WhatsAppWidgetConfig) => {
      const before = vi.getTimerCount();
      api().init({ phoneNumber: phone, shadowDom: false, ...config });
      const during = vi.getTimerCount();
      api().destroy();
      return { during: during - before, after: vi.getTimerCount() - before };
    };
    const none = leftover({});
    const interval = leftover({ businessHours: always(true) });
    const delayed = leftover({ businessHours: always(true), showAfter: 5000 });
    expect(interval.during).toBe(none.during + 1); // the 60s status interval
    expect(interval.after).toBe(none.after);
    expect(delayed.after).toBeLessThanOrEqual(none.after); // the pending showAfter timeout is cleared

    api().init({ phoneNumber: phone, shadowDom: false });
    api().destroy();
    expect(document.querySelector('.wcr-widget')).toBeNull();
    expect(document.getElementById('wcr-widget-styles')).toBeNull();
    api().init({ phoneNumber: phone });
    api().destroy();
    expect(host()).toBeNull();
  });

  it('is safe to call when nothing was created', () => {
    expect(() => { api().destroy(); api().open(); api().close(); }).not.toThrow();
  });
});

describe('accessibility', () => {
  it('has no axe violations for the open form with agents, hours and a greeting', async () => {
    api().init({
      agents: team, shadowDom: false, greeting: 'Hi', businessHours: always(false), showNotificationDot: true, includePageContext: true,
    });
    const closed = await axe.run(widget(), { rules: { 'color-contrast': { enabled: false } } });
    expect(closed.violations.map((v) => v.id)).toEqual([]);
    api().open();
    const open = await axe.run(widget(), { rules: { 'color-contrast': { enabled: false } } });
    expect(open.violations.map((v) => v.id)).toEqual([]);
  });
});

/** Describe a DOM tree with sorted attributes and generated ids replaced by placeholders, so React and vanilla output can be compared. */
function describeTree(root: Element) {
  const ids = new Map<string, string>();
  const norm = (value: string) => value.split(' ').map((token) => {
    if (!ids.has(token)) ids.set(token, `#${ids.size}`);
    return ids.get(token);
  }).join(' ');
  const skip = new Set(['checked', 'style']);
  const refs = new Set(['id', 'for', 'name', 'aria-controls', 'aria-labelledby', 'aria-describedby']);
  const walk = (node: Node): string => {
    if (node.nodeType === Node.TEXT_NODE) return node.textContent!.trim() ? JSON.stringify(node.textContent!.trim()) : '';
    if (node.nodeType !== Node.ELEMENT_NODE) return '';
    const el = node as Element;
    const attrs = [...el.attributes].filter((a) => !skip.has(a.name))
      .map((a) => `${a.name}=${refs.has(a.name) && !(a.name === 'name' && el.tagName !== 'INPUT') ? norm(a.value) : a.value}`)
      .sort().join(' ');
    return `<${el.tagName.toLowerCase()} ${attrs}>${[...el.childNodes].map(walk).join('')}</>`;
  };
  return walk(root);
}

describe('parity with the React component', () => {
  const monday10am = new Date('2026-03-02T10:00:00Z');
  const variants: [string, Partial<WhatsAppChatPropsLite>][] = [
    ['default closed', {}],
    ['open form', { defaultOpen: true }],
    ['agents with hours, greeting and dot', {
      defaultOpen: false, agents: [
        { ...team[0], businessHours: always(true) }, { ...team[1], role: undefined, businessHours: always(false) },
      ], greeting: 'Chat with us', showNotificationDot: true,
    }],
    ['offline single hours, icon variant, rtl, hidden fields', {
      defaultOpen: true, variant: 'icon', dir: 'rtl', theme: 'auto', size: 'lg', position: 'bottom-end', title: 'عنوان',
      fields: { subject: false }, defaultMessage: 'Hi', businessHours: { ...always(false), offlineMessage: 'Closed' },
    }],
    ['invalid number', { phoneNumber: '12', defaultOpen: true }],
    ['AI toolbar with a long default message', { defaultOpen: true, defaultMessage: 'a message that is long enough', ai: { polishMessage: async (d: string) => d } }],
    ['AI configured, short message', { defaultOpen: true, ai: { polishMessage: async (d: string) => d, routeAndTriage: async () => ({}) } }],
  ];
  type WhatsAppChatPropsLite = WhatsAppWidgetConfig;

  for (const [name, props] of variants) {
    it(`renders the same DOM: ${name}`, () => {
      vi.useFakeTimers({ now: monday10am });
      const config = { phoneNumber: phone, ...props } as WhatsAppWidgetConfig;
      api().init({ ...config, shadowDom: false });
      const vanilla = describeTree(widget());
      api().destroy();

      const { container } = render(<WhatsAppChat {...(config as object)} />);
      act(() => { vi.advanceTimersByTime(10); });
      const react = describeTree(container.firstElementChild!);
      expect(vanilla).toBe(react);
    });
  }
});
