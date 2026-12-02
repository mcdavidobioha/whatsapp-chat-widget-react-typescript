import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { App } from '../playground/src/App';
import { highlight, htmlCode, reactCode } from '../playground/src/codegen';
import { DEFAULTS, PRESETS, simulatedHours } from '../playground/src/config';
import { createMockTransport, mockAI, polishText } from '../playground/src/mock';
import { isOpenNow } from '../src/index.js';

beforeEach(() => sessionStorage.clear());
afterEach(() => { cleanup(); vi.useRealTimers(); vi.restoreAllMocks(); vi.unstubAllGlobals(); });

describe('code generator', () => {
  it('prints only what differs from the defaults', () => {
    expect(reactCode(DEFAULTS)).toBe(
      "import { WhatsAppChat } from 'whatsapp-chat-widget-react';\n\nexport function Chat() {\n  return (\n    <WhatsAppChat\n      phoneNumber=\"+15550100123\"\n    />\n  );\n}",
    );
    const code = reactCode({ ...DEFAULTS, theme: 'dark', position: 'left', showNotificationDot: true, greeting: 'Hi there' });
    expect(code).toContain('theme="dark"');
    expect(code).toContain('position="bottom-left"');
    expect(code).toContain('showNotificationDot\n');
    expect(code).toContain('greeting="Hi there"');
    expect(code).not.toContain('dir=');
    expect(code).not.toContain('title=');
  });

  it('prints launcher style and size only when changed', () => {
    expect(reactCode(DEFAULTS)).not.toContain('variant');
    const code = reactCode({ ...DEFAULTS, variant: 'icon', size: 'lg' });
    expect(code).toContain('variant="icon"');
    expect(code).toContain('size="lg"');
    expect(htmlCode({ ...DEFAULTS, variant: 'icon' })).toContain('data-variant="icon"');
  });

  it('generates agents, hours, transport and AI with the right imports', () => {
    const code = reactCode(PRESETS[2].config);
    expect(code).toContain("import { createWebhookTransport, createOpenAICompatibleAI } from 'whatsapp-chat-widget-react/adapters';");
    for (const part of ['const agents = [', 'const businessHours = {', 'const transport = createWebhookTransport(', 'const ai = createOpenAICompatibleAI(']) {
      expect(code).toContain(part);
    }
    for (const attr of ['agents={agents}', 'businessHours={businessHours}', 'transport={transport}', 'ai={ai}', 'includePageContext']) {
      expect(code).toContain(attr);
    }
    expect(code).not.toContain('phoneNumber='); // agents carry their own numbers
  });

  it('escapes quotes in text values', () => {
    expect(reactCode({ ...DEFAULTS, greeting: 'Say "hi"' })).toContain(`greeting={'Say "hi"'}`);
    expect(reactCode({ ...DEFAULTS, title: "We're here" })).toContain('title="We\'re here"');
  });

  it('uses data attributes for simple settings and init() for complex ones in the HTML snippet', () => {
    const simple = htmlCode({ ...DEFAULTS, showNotificationDot: true, includePageContext: true, theme: 'brand' as never });
    expect(simple).toContain('data-phone="+15550100123"');
    expect(simple).toContain('data-show-notification-dot="true"');
    expect(simple).toContain('data-include-page-context="true"');
    expect(simple).toContain('defer');
    expect(simple).not.toContain('WhatsAppChatWidget.init');

    const complex = htmlCode({ ...DEFAULTS, multiAgent: true, hoursEnabled: true, enableAI: true, transport: 'live' });
    expect(complex).toContain('WhatsAppChatWidget.init({');
    expect(complex).toContain('agents: [');
    expect(complex).toContain('ai: WhatsAppChatWidget.createOpenAICompatibleAI({');
    expect(complex).toContain('React-only');
    expect(complex).not.toContain('createWebhookTransport');
  });

  it('highlights without ever injecting markup from the code text', () => {
    const html = highlight(`<script src="x"></script> <b onclick="alert(1)"> 'a<b>' // <img src=x>`);
    expect(html).not.toContain('<b ');
    expect(html).not.toContain('<img');
    expect(html).toContain('&lt;img');
    expect(html).toContain('class="tok-s"');
  });
});

describe('simulated hours', () => {
  it('can be forced open or closed without touching the clock', () => {
    expect(isOpenNow(simulatedHours(false))).toBe(true);
    expect(isOpenNow(simulatedHours(true))).toBe(false);
  });
});

describe('mock AI and transport', () => {
  it('polishes rough text', async () => {
    expect(polishText('hi i cant login pls help asap')).toBe("Hello,\n\nHi I can't login please help as soon as possible.\n\nThank you.");
    vi.useFakeTimers();
    const promise = mockAI.polishMessage!('need a quote pls', { utm: {}, text: '' });
    await vi.advanceTimersByTimeAsync(600);
    await expect(promise).resolves.toContain('Need a quote please.');
  });

  it('routes by keyword, answers FAQs and ignores unknown agents', async () => {
    vi.useFakeTimers();
    const agents = [{ id: 'sales', name: 'Sales' }, { id: 'support', name: 'Support' }];
    const run = async (message: string, list?: typeof agents) => {
      const promise = mockAI.routeAndTriage!({ name: 'A', subject: 'S', message, agents: list });
      await vi.advanceTimersByTimeAsync(500);
      return promise;
    };
    expect(await run('how much is the price?', agents)).toEqual({ suggestedAgentId: 'sales' });
    expect(await run('there is a bug in login', agents)).toEqual({ suggestedAgentId: 'support' });
    expect((await run('what are your opening hours?', agents)).instantReply).toContain('Monday to Saturday');
    expect(await run('price?', undefined)).toEqual({});
    expect(await run('price?', [{ id: 'other', name: 'Other' }])).toEqual({});
  });

  it('replies 1.2 seconds after a message and stops after unsubscribe', async () => {
    vi.useFakeTimers();
    const transport = createMockTransport();
    const got: string[] = [];
    const stop = transport.subscribe!((m) => got.push(m.text));
    const sent = transport.sendMessage({ name: 'A', subject: 'S', message: 'what is the price?', utm: {}, timestamp: 1 });
    await vi.advanceTimersByTimeAsync(1199);
    expect(got).toHaveLength(0);
    await vi.advanceTimersByTimeAsync(1);
    expect(got).toHaveLength(1);
    expect(got[0]).toContain('$29');
    await expect(sent).resolves.toEqual({ messageId: 'mock-1', status: 'delivered' });
    stop();
    transport.sendMessage({ name: 'A', subject: 'S', message: 'hello', utm: {}, timestamp: 1 });
    await vi.advanceTimersByTimeAsync(2000);
    expect(got).toHaveLength(1);
  });
});

describe('playground app', () => {
  it('starts with the minimal preset and switches presets', () => {
    render(<App />);
    expect(screen.getByRole('button', { name: /Minimal form-first/ }).getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(screen.getByRole('button', { name: /AI triage/ }));
    expect(screen.getByRole('button', { name: /AI triage/ }).getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByText('Who would you like to chat with?')).toBeDefined();
    fireEvent.change(screen.getByLabelText('Message'), { target: { value: 'need a quote please' } });
    expect(screen.getByRole('button', { name: 'Polish with AI' })).toBeDefined();
  });

  it('toggles settings and updates the code live, and Reset defaults restores them', () => {
    render(<App />);
    fireEvent.click(screen.getByRole('radio', { name: 'Dark' }));
    fireEvent.click(screen.getByRole('switch', { name: 'Notification dot' }));
    const code = () => document.querySelector('#code-view')!.textContent!;
    expect(code()).toContain('theme="dark"');
    expect(code()).toContain('showNotificationDot');
    fireEvent.click(screen.getByRole('button', { name: 'Reset defaults' }));
    expect(code()).not.toContain('theme=');
    expect(screen.getByRole('radio', { name: 'Green' })).toHaveProperty('checked', true);
  });

  it('switches the code to HTML and copies it with confirmation', async () => {
    const writeText = vi.fn(async () => undefined);
    vi.stubGlobal('navigator', Object.assign(Object.create(navigator), { clipboard: { writeText } }));
    render(<App />);
    fireEvent.click(screen.getByRole('tab', { name: /HTML/ }));
    expect(document.querySelector('#code-view')!.textContent).toContain('standalone.global.js');
    fireEvent.click(screen.getByRole('button', { name: 'Copy code' }));
    await screen.findByRole('button', { name: 'Copied!' });
    expect(writeText).toHaveBeenCalledWith(expect.stringContaining('data-phone="+15550100123"'));
  });

  it('switches the launcher to icon only and resizes it', () => {
    render(<App />);
    const launcher = () => document.querySelector('.wcr-launcher')!;
    expect(launcher().getAttribute('data-variant')).toBe('pill');
    fireEvent.click(screen.getByRole('radio', { name: 'Icon only' }));
    expect(launcher().getAttribute('data-variant')).toBe('icon');
    fireEvent.click(screen.getByRole('radio', { name: 'Large' }));
    expect(document.querySelector('.wcr-widget')!.getAttribute('data-size')).toBe('lg');
    expect(document.querySelector('#code-view')!.textContent).toContain('variant="icon"');
  });

  it('simulates offline hours', () => {
    render(<App />);
    expect(screen.getByRole('switch', { name: 'Simulate offline hours' })).toHaveProperty('disabled', true);
    fireEvent.click(screen.getByRole('switch', { name: 'Business hours' }));
    expect(screen.getAllByText('Online').length).toBeGreaterThan(0);
    fireEvent.click(screen.getByRole('switch', { name: 'Simulate offline hours' }));
    expect(screen.getAllByText('Offline').length).toBeGreaterThan(0);
    expect(screen.getAllByText(/We're offline right now/).length).toBeGreaterThan(0);
  });

  it('openWithDraft() fills the form from outside the widget', () => {
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Test openWithDraft()' }));
    expect((screen.getByLabelText('Subject') as HTMLInputElement).value).toBe('Enterprise Plan Inquiry');
    expect((screen.getByLabelText('Message') as HTMLTextAreaElement).value).toContain('Enterprise plan');
    expect(document.activeElement).toBe(screen.getByLabelText('Name'));
  });

  it('shows what WhatsApp would open instead of opening a real chat', async () => {
    render(<App />);
    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Ada' } });
    fireEvent.change(screen.getByLabelText('Subject'), { target: { value: 'Pricing' } });
    fireEvent.change(screen.getByLabelText('Message'), { target: { value: 'Hello there' } });
    fireEvent.submit(screen.getByLabelText('Message').closest('form')!);
    const preview = (await screen.findByText('WhatsApp would open here')).closest('aside')!;
    expect(within(preview).getByText('+15550100123')).toBeDefined();
    expect(preview.textContent).toContain('Hello there');
    fireEvent.click(within(preview).getByRole('button', { name: 'Dismiss preview' }));
    expect(screen.queryByText('WhatsApp would open here')).toBeNull();
  });

  it('runs a live conversation with a simulated reply', async () => {
    vi.useFakeTimers();
    render(<App />);
    fireEvent.click(screen.getByRole('radio', { name: 'Live chat' }));
    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Ada' } });
    fireEvent.change(screen.getByLabelText('Subject'), { target: { value: 'Pricing' } });
    fireEvent.change(screen.getByLabelText('Message'), { target: { value: 'what is the price?' } });
    fireEvent.submit(screen.getByLabelText('Message').closest('form')!);
    expect(screen.getByRole('log')).toBeDefined();
    await act(async () => { await vi.advanceTimersByTimeAsync(1300); });
    expect(screen.getByRole('log').textContent).toContain('$29');
  });

  it('polishes with AI, can undo, and routes a keyword to Sales', async () => {
    vi.useFakeTimers();
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: /Multi-agent/ }));
    fireEvent.click(screen.getByRole('switch', { name: 'Simulated AI' }));
    const box = screen.getByLabelText('Message') as HTMLTextAreaElement;
    fireEvent.change(box, { target: { value: 'need a quote pls' } });
    fireEvent.click(screen.getByRole('button', { name: 'Polish with AI' }));
    await act(async () => { await vi.advanceTimersByTimeAsync(600); });
    expect(box.value).toContain('Need a quote please.');
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
    expect(box.value).toBe('need a quote pls');

    fireEvent.click(screen.getByRole('radio', { name: /Tech Support/ }));
    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Ada' } });
    fireEvent.change(screen.getByLabelText('Subject'), { target: { value: 'Pricing' } });
    fireEvent.submit(box.closest('form')!);
    await act(async () => { await vi.advanceTimersByTimeAsync(500); });
    expect(screen.getAllByText('Routed to Sales').length).toBeGreaterThan(0);
  });
});
