import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import {
  WhatsAppChat, WhatsAppWidgetProvider, useWhatsAppWidget,
  type IncomingMessage, type WhatsAppTransportAdapter,
} from '../src/index.js';
import { createWebhookTransport } from '../src/adapters/index.js';

const phone = '+12025550123';
const team = [
  { id: 'sales', name: 'Sales', phoneNumber: '+2348011111111' },
  { id: 'support', name: 'Support', phoneNumber: '+2348022222222' },
];

beforeEach(() => sessionStorage.clear());
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  sessionStorage.clear();
});

function fill(label: string, value: string) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
}
function submitForm(message = 'Hello there') {
  fill('Name', 'Ada');
  fill('Subject', 'Pricing');
  fill('Message', message);
  fireEvent.submit(screen.getByRole('button', { name: /Open in WhatsApp|Checking/ }).closest('form')!);
}

/** A live adapter whose replies the test controls. */
function fakeTransport() {
  let push: (m: IncomingMessage) => void = () => undefined;
  const unsubscribe = vi.fn();
  const sendMessage = vi.fn(async () => ({ messageId: 'srv-1', status: 'delivered' as const }));
  const subscribe = vi.fn((cb: (m: IncomingMessage) => void) => { push = cb; return unsubscribe; });
  const transport: WhatsAppTransportAdapter = { mode: 'live', sendMessage, subscribe };
  return { transport, sendMessage, subscribe, unsubscribe, reply: (m: IncomingMessage) => act(() => push(m)) };
}

describe('live chat transport', () => {
  it('moves from the form into a conversation, without opening wa.me', async () => {
    const open = vi.spyOn(window, 'open').mockReturnValue(null);
    const fake = fakeTransport();
    render(<WhatsAppChat phoneNumber={phone} defaultOpen transport={fake.transport} />);
    submitForm('Is the studio open?');
    const log = await screen.findByRole('log');
    expect(log.getAttribute('aria-live')).toBe('polite');
    expect(open).not.toHaveBeenCalled();
    expect(log.textContent).toContain('Is the studio open?');
    expect(fake.sendMessage).toHaveBeenCalledTimes(1);
    expect(fake.sendMessage.mock.calls[0][0]).toMatchObject({ name: 'Ada', subject: 'Pricing', message: 'Is the studio open?' });
    await waitFor(() => expect(screen.getByText('Delivered')).not.toBeNull());
  });

  it('shows incoming messages, ignores duplicates and stops listening on unmount', async () => {
    const fake = fakeTransport();
    const { unmount } = render(<WhatsAppChat phoneNumber={phone} defaultOpen transport={fake.transport} />);
    submitForm();
    await screen.findByRole('log');
    const msg: IncomingMessage = { id: 'a1', text: 'Hi Ada, how can I help?', sender: 'agent', timestamp: Date.now() };
    await fake.reply(msg);
    await fake.reply(msg);
    expect(screen.getAllByText('Hi Ada, how can I help?')).toHaveLength(1);
    expect(fake.subscribe.mock.calls[0][1]).toMatchObject({ sessionId: expect.any(String) });
    unmount();
    expect(fake.unsubscribe).toHaveBeenCalled();
  });

  it('sends from the composer on Enter, but Shift+Enter only adds a newline', async () => {
    const fake = fakeTransport();
    render(<WhatsAppChat phoneNumber={phone} defaultOpen transport={fake.transport} />);
    submitForm();
    await screen.findByRole('log');
    const composer = screen.getByLabelText('Your message');
    fireEvent.change(composer, { target: { value: 'second message' } });
    fireEvent.keyDown(composer, { key: 'Enter', shiftKey: true });
    expect(fake.sendMessage).toHaveBeenCalledTimes(1);
    fireEvent.keyDown(composer, { key: 'Enter' });
    await waitFor(() => expect(fake.sendMessage).toHaveBeenCalledTimes(2));
    expect(fake.sendMessage.mock.calls[1][0]).toMatchObject({ message: 'second message' });
    expect((composer as HTMLTextAreaElement).value).toBe('');
  });

  it('marks a failed message and retries it', async () => {
    const fake = fakeTransport();
    fake.sendMessage.mockRejectedValueOnce(new Error('offline'));
    render(<WhatsAppChat phoneNumber={phone} defaultOpen transport={fake.transport} />);
    submitForm('hello');
    await screen.findByText(/Not sent/);
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    await waitFor(() => expect(screen.getByText('Delivered')).not.toBeNull());
    expect(fake.sendMessage).toHaveBeenCalledTimes(2);
  });

  it('keeps the conversation across a reload, keyed by widgetId, and can end it', async () => {
    const fake = fakeTransport();
    const first = render(<WhatsAppChat phoneNumber={phone} defaultOpen transport={fake.transport} widgetId="shop" />);
    submitForm('Remember me');
    await screen.findByRole('log');
    expect(sessionStorage.getItem('wcr:session:shop')).toContain('Remember me');
    expect(sessionStorage.getItem('wcr:session:other')).toBeNull();
    first.unmount();

    render(<WhatsAppChat phoneNumber={phone} defaultOpen transport={fakeTransport().transport} widgetId="shop" />);
    expect((await screen.findByRole('log')).textContent).toContain('Remember me');

    fireEvent.click(screen.getByRole('button', { name: 'End chat' }));
    expect(sessionStorage.getItem('wcr:session:shop')).toBeNull();
    expect(screen.queryByRole('log')).toBeNull();
  });

  it('hands the transcript to wa.me from the header button', async () => {
    const open = vi.spyOn(window, 'open').mockReturnValue(null);
    const fake = fakeTransport();
    render(<WhatsAppChat phoneNumber={phone} defaultOpen transport={fake.transport} />);
    submitForm('First question');
    await screen.findByRole('log');
    await fake.reply({ id: 'r1', text: 'First answer', sender: 'agent', timestamp: Date.now() });
    fireEvent.click(screen.getByRole('button', { name: 'Continue on WhatsApp app' }));
    const text = new URL(String(open.mock.calls[0][0])).searchParams.get('text')!;
    expect(text).toContain('You: First question');
    expect(text).toContain('Agent: First answer');
    expect(new URL(String(open.mock.calls[0][0])).pathname).toBe('/12025550123');
  });

  it('works without a phone number in live mode (no handoff button)', async () => {
    const fake = fakeTransport();
    render(<WhatsAppChat defaultOpen transport={fake.transport} />);
    expect(screen.queryByText(/phone number is invalid/)).toBeNull();
    submitForm();
    await screen.findByRole('log');
    expect(screen.queryByRole('button', { name: 'Continue on WhatsApp app' })).toBeNull();
  });
});

describe('createWebhookTransport', () => {
  it('POSTs the message with your headers and reads the message id', async () => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ id: 'm-9' }), { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);
    const t = createWebhookTransport({ sendUrl: 'https://n8n.example/hook', headers: { Authorization: 'Bearer x' } });
    const result = await t.sendMessage({ name: 'A', subject: 'S', message: 'M', utm: {}, timestamp: 1 });
    expect(result).toEqual({ messageId: 'm-9', status: 'sent' });
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('https://n8n.example/hook');
    expect((init.headers as Record<string, string>).Authorization).toBe('Bearer x');
    expect(JSON.parse(String(init.body))).toMatchObject({ message: 'M' });
  });

  it('rejects on a failed response so the widget can show a retry', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('no', { status: 502 })));
    const t = createWebhookTransport({ sendUrl: 'https://x.example' });
    await expect(t.sendMessage({ name: '', subject: '', message: 'M', utm: {}, timestamp: 1 })).rejects.toThrow('502');
  });

  it('polls for replies, de-duplicates them, and stops when unsubscribed', async () => {
    vi.useFakeTimers();
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ messages: [{ id: 'p1', text: 'hello', timestamp: 5 }, { id: 'p1', text: 'hello' }] }), { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);
    const t = createWebhookTransport({ sendUrl: 'https://x.example/send', pollUrl: 'https://x.example/poll', pollIntervalMs: 1000 });
    const got: IncomingMessage[] = [];
    const stop = t.subscribe!((m) => got.push(m), { sessionId: 'abc' });
    await vi.advanceTimersByTimeAsync(0);
    await vi.advanceTimersByTimeAsync(1000);
    expect(got).toEqual([{ id: 'p1', text: 'hello', sender: 'agent', timestamp: 5 }]);
    expect(String(fetchMock.mock.calls[0][0])).toContain('session=abc');
    expect(String(fetchMock.mock.calls[1][0])).toContain('since=5');
    stop();
    const calls = fetchMock.mock.calls.length;
    await vi.advanceTimersByTimeAsync(5000);
    expect(fetchMock.mock.calls.length).toBe(calls);
  });

  it('has no polling when no pollUrl is given', () => {
    expect(createWebhookTransport({ sendUrl: 'https://x.example' }).subscribe).toBeUndefined();
  });
});

describe('AI: Polish with AI', () => {
  it('replaces the draft, announces it, and restores the original with Undo', async () => {
    const polishMessage = vi.fn(async (draft: string) => `Polished: ${draft}`);
    render(<WhatsAppChat phoneNumber={phone} defaultOpen ai={{ polishMessage }} />);
    fill('Message', 'need quote');
    fireEvent.click(screen.getByRole('button', { name: 'Polish with AI' }));
    expect(screen.getByRole('button', { name: 'Polishing…' })).toHaveProperty('disabled', true);
    await waitFor(() => expect((screen.getByLabelText('Message') as HTMLTextAreaElement).value).toBe('Polished: need quote'));
    expect(polishMessage.mock.calls[0][0]).toBe('need quote');
    expect(polishMessage.mock.calls[0][1]).toHaveProperty('utm');
    expect(screen.getByText('Message polished. Undo is available.')).not.toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
    expect((screen.getByLabelText('Message') as HTMLTextAreaElement).value).toBe('need quote');
    expect(screen.queryByRole('button', { name: 'Undo' })).toBeNull();
  });

  it('keeps the text and says so when the AI fails; shows no button without polishMessage', async () => {
    render(<WhatsAppChat phoneNumber={phone} defaultOpen ai={{ polishMessage: async () => { throw new Error('quota'); } }} />);
    fill('Message', 'keep me as it is');
    fireEvent.click(screen.getByRole('button', { name: 'Polish with AI' }));
    expect((await screen.findByRole('alert')).textContent).toContain("Couldn't polish with AI");
    expect((screen.getByLabelText('Message') as HTMLTextAreaElement).value).toBe('keep me as it is');
    cleanup();
    render(<WhatsAppChat phoneNumber={phone} defaultOpen />);
    expect(screen.queryByRole('button', { name: 'Polish with AI' })).toBeNull();
  });

  it('only offers the button once the draft has 10 characters', () => {
    const polishMessage = vi.fn(async (d: string) => d);
    render(<WhatsAppChat phoneNumber={phone} defaultOpen ai={{ polishMessage }} />);
    expect(screen.queryByRole('button', { name: 'Polish with AI' })).toBeNull();
    fill('Message', 'too short');
    expect(screen.queryByRole('button', { name: 'Polish with AI' })).toBeNull();
    fill('Message', 'long enough now');
    expect(screen.getByRole('button', { name: 'Polish with AI' })).not.toBeNull();
    fill('Message', 'short');
    expect(screen.queryByRole('button', { name: 'Polish with AI' })).toBeNull();
    expect(polishMessage).not.toHaveBeenCalled();
  });
});

describe('AI: routing and instant replies', () => {
  it('routes to the suggested agent, shows a badge, and uses the refined message', async () => {
    const open = vi.spyOn(window, 'open').mockReturnValue(null);
    const onSend = vi.fn();
    const routeAndTriage = vi.fn(async () => ({ suggestedAgentId: 'support', refinedMessage: 'Refined text' }));
    render(<WhatsAppChat agents={team} defaultOpen ai={{ routeAndTriage }} onSend={onSend} />);
    submitForm('my login broke');
    await waitFor(() => expect(open).toHaveBeenCalled());
    expect(routeAndTriage).toHaveBeenCalledWith({
      name: 'Ada', subject: 'Pricing', message: 'my login broke',
      agents: [{ id: 'sales', name: 'Sales' }, { id: 'support', name: 'Support' }], // ids, names and roles only: no phone numbers
    });
    const url = new URL(String(open.mock.calls[0][0]));
    expect(url.pathname).toBe('/2348022222222');
    expect(url.searchParams.get('text')).toContain('Refined text');
    expect(onSend.mock.calls[0][1]).toMatchObject({ id: 'support' });
    expect(screen.getByText('Routed to Support')).not.toBeNull();
    expect((screen.getByLabelText(/Support/) as HTMLInputElement).checked).toBe(true);
  });

  it('ignores an unknown agent id and still sends when triage throws', async () => {
    const open = vi.spyOn(window, 'open').mockReturnValue(null);
    render(<WhatsAppChat agents={team} defaultOpen ai={{ routeAndTriage: async () => ({ suggestedAgentId: 'ghost' }) }} />);
    submitForm();
    await waitFor(() => expect(open).toHaveBeenCalledTimes(1));
    expect(new URL(String(open.mock.calls[0][0])).pathname).toBe('/2348011111111');
    expect(screen.queryByText(/Routed to/)).toBeNull();
    cleanup();
    const open2 = vi.spyOn(window, 'open').mockReturnValue(null);
    render(<WhatsAppChat phoneNumber={phone} defaultOpen ai={{ routeAndTriage: async () => { throw new Error('down'); } }} />);
    submitForm();
    await waitFor(() => expect(open2).toHaveBeenCalled());
  });

  it('shows an instant reply; "That solved it" ends it without opening WhatsApp or the webhook', async () => {
    const open = vi.spyOn(window, 'open').mockReturnValue(null);
    const beacon = vi.fn(() => true);
    vi.stubGlobal('navigator', Object.assign(Object.create(navigator), { sendBeacon: beacon }));
    const onDeflection = vi.fn();
    render(<WhatsAppChat phoneNumber={phone} defaultOpen webhookUrl="https://hooks.example/l" onDeflection={onDeflection}
      ai={{ routeAndTriage: async () => ({ instantReply: 'We open at 9am.' }) }} />);
    submitForm('When do you open?');
    expect(await screen.findByText('We open at 9am.')).not.toBeNull();
    expect(open).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'That solved it' }));
    expect(screen.getByText('Glad that helped!')).not.toBeNull();
    expect(onDeflection).toHaveBeenCalledWith(expect.objectContaining({ reply: 'We open at 9am.', resolved: true }));
    expect(open).not.toHaveBeenCalled();
    expect(beacon).not.toHaveBeenCalled();
  });

  it('"Still need a human" continues to WhatsApp', async () => {
    const open = vi.spyOn(window, 'open').mockReturnValue(null);
    const onDeflection = vi.fn();
    render(<WhatsAppChat phoneNumber={phone} defaultOpen onDeflection={onDeflection}
      ai={{ routeAndTriage: async () => ({ instantReply: 'Try the FAQ.' }) }} />);
    submitForm('Complex thing');
    await screen.findByText('Try the FAQ.');
    fireEvent.click(screen.getByRole('button', { name: 'Still need a human on WhatsApp' }));
    await waitFor(() => expect(open).toHaveBeenCalledTimes(1));
    expect(new URL(String(open.mock.calls[0][0])).searchParams.get('text')).toContain('Complex thing');
    expect(onDeflection).toHaveBeenCalledWith(expect.objectContaining({ resolved: false }));
  });
});

describe('lead webhooks', () => {
  it('fires a beacon with the full payload and opens WhatsApp at the same time', () => {
    const open = vi.spyOn(window, 'open').mockReturnValue(null);
    const beacon = vi.fn((_url: string, _body: Blob) => true);
    vi.stubGlobal('navigator', Object.assign(Object.create(navigator), { sendBeacon: beacon }));
    window.history.pushState({}, '', '/pricing?utm_source=ads&secret=1');
    document.title = 'Pricing';
    render(<WhatsAppChat agents={team} defaultOpen includePageContext webhookUrl="https://hooks.example/lead" />);
    submitForm('Hello');
    expect(open).toHaveBeenCalledTimes(1); // synchronous: no popup blocker problem
    expect(beacon).toHaveBeenCalledTimes(1);
    expect(beacon.mock.calls[0][0]).toBe('https://hooks.example/lead');
    return beacon.mock.calls[0][1].text().then((json) => {
      const body = JSON.parse(json);
      expect(body).toMatchObject({
        name: 'Ada', subject: 'Pricing', message: 'Hello',
        selectedAgent: { id: 'sales', name: 'Sales' },
        pageContext: { title: 'Pricing', url: expect.stringContaining('/pricing') },
        utm: { utm_source: 'ads' },
        timestamp: expect.any(Number),
      });
      expect(JSON.stringify(body)).not.toContain('secret');
      expect(JSON.stringify(body)).not.toContain('+234'); // no phone numbers in the payload
    });
  });

  it('falls back to fetch with keepalive when sendBeacon is missing or refuses', () => {
    vi.spyOn(window, 'open').mockReturnValue(null);
    const fetchMock = vi.fn(async () => new Response('', { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);
    vi.stubGlobal('navigator', Object.assign(Object.create(navigator), { sendBeacon: () => false }));
    render(<WhatsAppChat phoneNumber={phone} defaultOpen webhookUrl="https://hooks.example/lead" />);
    submitForm();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect((fetchMock.mock.calls[0] as unknown as [string, RequestInit])[1]).toMatchObject({ method: 'POST', keepalive: true });
  });

  it('never blocks the visitor when the webhook throws or rejects', async () => {
    const open = vi.spyOn(window, 'open').mockReturnValue(null);
    vi.stubGlobal('fetch', vi.fn(() => Promise.reject(new Error('network'))));
    vi.stubGlobal('navigator', Object.assign(Object.create(navigator), { sendBeacon: () => { throw new Error('boom'); } }));
    render(<WhatsAppChat phoneNumber={phone} defaultOpen webhookUrl="https://hooks.example/lead" />);
    submitForm();
    expect(open).toHaveBeenCalledTimes(1);
  });

  it('awaits an async onBeforeHandoff, but only up to the timeout, and ignores its errors', async () => {
    vi.useFakeTimers();
    const open = vi.spyOn(window, 'open').mockReturnValue(null);
    const onBeforeHandoff = vi.fn(() => new Promise<void>(() => undefined)); // never resolves
    render(<WhatsAppChat phoneNumber={phone} defaultOpen onBeforeHandoff={onBeforeHandoff} />);
    submitForm();
    expect(onBeforeHandoff).toHaveBeenCalledWith(expect.objectContaining({ message: 'Hello there' }));
    expect(open).not.toHaveBeenCalled();
    await act(async () => { await vi.advanceTimersByTimeAsync(1500); });
    expect(open).toHaveBeenCalledTimes(1);
    cleanup();
    const open2 = vi.spyOn(window, 'open').mockReturnValue(null);
    render(<WhatsAppChat phoneNumber={phone} defaultOpen onBeforeHandoff={async () => { throw new Error('crm down'); }} />);
    submitForm();
    await act(async () => { await vi.advanceTimersByTimeAsync(0); });
    expect(open2).toHaveBeenCalled();
  });

  it('offers an "Open WhatsApp" link when the browser has no click activation left', async () => {
    const open = vi.spyOn(window, 'open').mockReturnValue(null);
    vi.stubGlobal('navigator', Object.assign(Object.create(navigator), { userActivation: { isActive: false } }));
    render(<WhatsAppChat phoneNumber={phone} defaultOpen onBeforeHandoff={async () => undefined} />);
    submitForm();
    const link = await screen.findByRole('link', { name: 'Open WhatsApp' });
    expect(link.getAttribute('href')).toContain('https://wa.me/12025550123');
    expect(open).not.toHaveBeenCalled();
  });
});

describe('useWhatsAppWidget', () => {
  function Controls() {
    const w = useWhatsAppWidget();
    return (
      <div>
        <output data-testid="state">{String(w.isOpen)}</output>
        <button onClick={w.open}>ext-open</button>
        <button onClick={w.close}>ext-close</button>
        <button onClick={w.toggle}>ext-toggle</button>
        <button onClick={() => w.openWithDraft({ message: 'I want the Pro plan', subject: 'Pro plan', agentId: 'support' })}>ext-draft</button>
      </div>
    );
  }

  it('opens, closes and toggles from outside and reports isOpen', () => {
    render(<WhatsAppWidgetProvider><WhatsAppChat phoneNumber={phone} /><Controls /></WhatsAppWidgetProvider>);
    const launcher = screen.getByRole('button', { name: 'Chat on WhatsApp' });
    expect(screen.getByTestId('state').textContent).toBe('false');
    fireEvent.click(screen.getByText('ext-open'));
    expect(launcher.getAttribute('aria-expanded')).toBe('true');
    expect(screen.getByTestId('state').textContent).toBe('true');
    fireEvent.click(screen.getByText('ext-toggle'));
    expect(launcher.getAttribute('aria-expanded')).toBe('false');
    fireEvent.click(screen.getByText('ext-toggle'));
    expect(screen.getByTestId('state').textContent).toBe('true');
    fireEvent.click(screen.getByText('ext-close'));
    expect(screen.getByTestId('state').textContent).toBe('false');
    fireEvent.click(launcher);
    expect(screen.getByTestId('state').textContent).toBe('true'); // visitor clicks are reflected too
  });

  it('openWithDraft fills the form, selects the agent and focuses the first empty field', () => {
    render(<WhatsAppWidgetProvider><WhatsAppChat agents={team} /><Controls /></WhatsAppWidgetProvider>);
    fireEvent.click(screen.getByText('ext-draft'));
    expect((screen.getByLabelText('Message') as HTMLTextAreaElement).value).toBe('I want the Pro plan');
    expect((screen.getByLabelText('Subject') as HTMLInputElement).value).toBe('Pro plan');
    expect((screen.getByLabelText('Name') as HTMLInputElement).value).toBe('');
    expect(document.activeElement).toBe(screen.getByLabelText('Name'));
    expect((screen.getByLabelText(/Support/) as HTMLInputElement).checked).toBe(true);
  });

  it('focuses the message when everything else is filled', () => {
    function Fill() {
      const w = useWhatsAppWidget();
      return <button onClick={() => w.openWithDraft({ name: 'Ada', subject: 'Hi' })}>fill</button>;
    }
    render(<WhatsAppWidgetProvider><WhatsAppChat phoneNumber={phone} /><Fill /></WhatsAppWidgetProvider>);
    fireEvent.click(screen.getByText('fill'));
    expect(document.activeElement).toBe(screen.getByLabelText('Message'));
  });

  it('runs calls made before the widget appears (showAfter)', () => {
    vi.useFakeTimers();
    render(<WhatsAppWidgetProvider><WhatsAppChat phoneNumber={phone} showAfter={2000} /><Controls /></WhatsAppWidgetProvider>);
    fireEvent.click(screen.getByText('ext-draft'));
    expect(screen.queryByLabelText('Message')).toBeNull();
    act(() => { vi.advanceTimersByTime(2000); });
    expect((screen.getByLabelText('Message') as HTMLTextAreaElement).value).toBe('I want the Pro plan');
    expect(screen.getByRole('button', { name: 'Chat on WhatsApp' }).getAttribute('aria-expanded')).toBe('true');
  });

  it('does not queue a draft during a live chat (it would otherwise appear after End chat)', async () => {
    const fake = fakeTransport();
    function Draft() {
      const w = useWhatsAppWidget();
      return <button onClick={() => w.openWithDraft({ message: 'stale draft' })}>draft-now</button>;
    }
    render(<WhatsAppWidgetProvider><WhatsAppChat phoneNumber={phone} defaultOpen transport={fake.transport} /><Draft /></WhatsAppWidgetProvider>);
    submitForm('hello');
    await screen.findByRole('log');
    fireEvent.click(screen.getByText('draft-now'));
    fireEvent.click(screen.getByRole('button', { name: 'End chat' }));
    expect((screen.getByLabelText('Message') as HTMLTextAreaElement).value).toBe('');
  });

  it('throws a helpful error outside the provider, while the widget itself works without one', () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    expect(() => render(<Controls />)).toThrow('inside <WhatsAppWidgetProvider>');
    cleanup();
    render(<WhatsAppChat phoneNumber={phone} />);
    fireEvent.click(screen.getByRole('button', { name: 'Chat on WhatsApp' }));
    expect(screen.getByLabelText('Message')).not.toBeNull();
  });
});

describe('accessibility of the new views', () => {
  it('has no axe violations in the live chat, AI toolbar and instant reply', async () => {
    const axe = (await import('axe-core')).default;
    const check = async (node: Element) => (await axe.run(node, { rules: { 'color-contrast': { enabled: false } } })).violations.map((v) => v.id);

    const fake = fakeTransport();
    const live = render(<WhatsAppChat phoneNumber={phone} defaultOpen transport={fake.transport} />);
    submitForm('hi');
    await screen.findByRole('log');
    await fake.reply({ id: 'z', text: 'Hello!', sender: 'agent', timestamp: Date.now() });
    expect(await check(live.container)).toEqual([]);
    cleanup();

    const ai = render(<WhatsAppChat phoneNumber={phone} defaultOpen ai={{ polishMessage: async (d) => d, routeAndTriage: async () => ({ instantReply: 'Answer' }) }} />);
    expect(await check(ai.container)).toEqual([]);
    submitForm();
    await screen.findByText('Answer');
    expect(await check(ai.container)).toEqual([]);
  });
});
