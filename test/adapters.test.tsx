import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { WhatsAppChat } from '../src/index.js';
import { createOpenAICompatibleAI, createWebhookTransport } from '../src/adapters/index.js';

afterEach(() => { cleanup(); vi.unstubAllGlobals(); vi.restoreAllMocks(); });

const reply = (content: unknown, status = 200) => new Response(JSON.stringify({ choices: [{ message: { content } }] }), { status });
const sent = (fetchMock: ReturnType<typeof vi.fn>, n = 0) => {
  const [url, init] = fetchMock.mock.calls[n] as [string, RequestInit];
  return { url, init, body: JSON.parse(String(init.body)) };
};
const agents = [{ id: 'sales', name: 'Sales', role: 'Quotes' }, { id: 'support', name: 'Support' }];
const ctx = { title: 'Pricing', utm: {}, text: '' };

describe('createOpenAICompatibleAI: polishMessage', () => {
  it('posts a chat completion to your endpoint and returns choices[0].message.content', async () => {
    const fetchMock = vi.fn(async () => reply('  A clearer message.  '));
    vi.stubGlobal('fetch', fetchMock);
    const ai = createOpenAICompatibleAI({ endpoint: '/api/ai', model: 'gpt-4.1-mini', headers: { 'X-App': 'shop' } });
    await expect(ai.polishMessage!('need quote asap pls', ctx)).resolves.toBe('A clearer message.');
    const { url, init, body } = sent(fetchMock);
    expect(url).toBe('/api/ai');
    expect(init.method).toBe('POST');
    expect((init.headers as Record<string, string>)).toMatchObject({ 'Content-Type': 'application/json', 'X-App': 'shop' });
    expect(body.model).toBe('gpt-4.1-mini');
    expect(body.messages[0].role).toBe('system');
    expect(body.messages[0].content).toContain('Pricing'); // page title as context
    expect(body.messages[1]).toEqual({ role: 'user', content: 'need quote asap pls' });
  });

  it('uses your systemPrompt instead of the default', async () => {
    const fetchMock = vi.fn(async () => reply('ok'));
    vi.stubGlobal('fetch', fetchMock);
    await createOpenAICompatibleAI({ endpoint: '/x', model: 'm', systemPrompt: 'Translate to French.' }).polishMessage!('hello there', { utm: {}, text: '' });
    expect(sent(fetchMock).body.messages[0].content).toBe('Translate to French.');
  });

  it('rejects on HTTP errors and on responses without content, so the widget keeps the text', async () => {
    const ai = createOpenAICompatibleAI({ endpoint: '/x', model: 'm' });
    vi.stubGlobal('fetch', vi.fn(async () => reply('x', 429)));
    await expect(ai.polishMessage!('hello there friend', ctx)).rejects.toThrow('429');
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ choices: [] }), { status: 200 })));
    await expect(ai.polishMessage!('hello there friend', ctx)).rejects.toThrow('no message content');
    vi.stubGlobal('fetch', vi.fn(async () => reply('   ')));
    await expect(ai.polishMessage!('hello there friend', ctx)).rejects.toThrow();
  });

  it('has no routing unless enableRouting is set', () => {
    expect(createOpenAICompatibleAI({ endpoint: '/x', model: 'm' }).routeAndTriage).toBeUndefined();
    expect(createOpenAICompatibleAI({ endpoint: '/x', model: 'm', enableRouting: true }).routeAndTriage).toBeTypeOf('function');
  });
});

describe('createOpenAICompatibleAI: routeAndTriage', () => {
  const payload = { name: 'Ada', subject: 'Login', message: 'I cannot log in', agents };

  it('sends the agents and parses the structured answer', async () => {
    const fetchMock = vi.fn(async () => reply('{"suggestedAgentId":"support","instantReply":"Reset it at /reset.","refinedMessage":null}'));
    vi.stubGlobal('fetch', fetchMock);
    const ai = createOpenAICompatibleAI({ endpoint: '/x', model: 'm', enableRouting: true, systemPrompt: 'We sell shoes. Reset link: /reset.' });
    await expect(ai.routeAndTriage!(payload)).resolves.toEqual({ suggestedAgentId: 'support', instantReply: 'Reset it at /reset.' });
    const { body } = sent(fetchMock);
    expect(body.messages[0].content).toContain('We sell shoes');
    expect(body.messages[0].content).toContain('suggestedAgentId');
    expect(body.messages[1].content).toContain('- sales: Sales (Quotes)');
    expect(body.messages[1].content).toContain('- support: Support');
    expect(body.messages[1].content).toContain('I cannot log in');
  });

  it('copes with code fences and surrounding prose', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => reply('Sure!\n```json\n{"suggestedAgentId":"sales","refinedMessage":"Please send a quote."}\n```')));
    const ai = createOpenAICompatibleAI({ endpoint: '/x', model: 'm', enableRouting: true });
    await expect(ai.routeAndTriage!(payload)).resolves.toEqual({ suggestedAgentId: 'sales', refinedMessage: 'Please send a quote.' });
  });

  it('drops an agent id the model invented and empty strings', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => reply('{"suggestedAgentId":"billing","instantReply":"  ","refinedMessage":""}')));
    const ai = createOpenAICompatibleAI({ endpoint: '/x', model: 'm', enableRouting: true });
    await expect(ai.routeAndTriage!(payload)).resolves.toEqual({});
  });

  it('throws on a non-JSON answer so the widget sends the visitor through unchanged', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => reply('I am not sure.')));
    const ai = createOpenAICompatibleAI({ endpoint: '/x', model: 'm', enableRouting: true });
    await expect(ai.routeAndTriage!(payload)).rejects.toThrow('not JSON');
  });
});

describe('createOpenAICompatibleAI with the widget', () => {
  it('polishes, then undo restores the original', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => reply('Hello, could I get a quote for 20 chairs?')));
    const ai = createOpenAICompatibleAI({ endpoint: '/api/ai', model: 'm' });
    render(<WhatsAppChat phoneNumber="+12025550123" defaultOpen ai={ai} />);
    const box = screen.getByLabelText('Message') as HTMLTextAreaElement;
    fireEvent.change(box, { target: { value: 'quote 20 chairs pls' } });
    fireEvent.click(screen.getByRole('button', { name: 'Polish with AI' }));
    await waitFor(() => expect(box.value).toBe('Hello, could I get a quote for 20 chairs?'));
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
    expect(box.value).toBe('quote 20 chairs pls');
  });

  it('routes to the chosen agent and shows the badge', async () => {
    const open = vi.spyOn(window, 'open').mockReturnValue(null);
    vi.stubGlobal('fetch', vi.fn(async () => reply('{"suggestedAgentId":"support"}')));
    const ai = createOpenAICompatibleAI({ endpoint: '/api/ai', model: 'm', enableRouting: true });
    render(<WhatsAppChat defaultOpen ai={ai} agents={[
      { id: 'sales', name: 'Sales', phoneNumber: '+2348011111111' }, { id: 'support', name: 'Support', phoneNumber: '+2348022222222' },
    ]} />);
    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Ada' } });
    fireEvent.change(screen.getByLabelText('Subject'), { target: { value: 'Login' } });
    fireEvent.change(screen.getByLabelText('Message'), { target: { value: 'cannot log in' } });
    fireEvent.submit(screen.getByLabelText('Message').closest('form')!);
    await waitFor(() => expect(open).toHaveBeenCalled());
    expect(new URL(String(open.mock.calls[0][0])).pathname).toBe('/2348022222222');
    expect(screen.getByText('Routed to Support')).not.toBeNull();
  });

  it('never sends phone numbers to the model', async () => {
    vi.spyOn(window, 'open').mockReturnValue(null);
    const fetchMock = vi.fn(async () => reply('{}'));
    vi.stubGlobal('fetch', fetchMock);
    render(<WhatsAppChat defaultOpen ai={createOpenAICompatibleAI({ endpoint: '/x', model: 'm', enableRouting: true })}
      agents={[{ id: 'sales', name: 'Sales', phoneNumber: '+2348011111111' }]} />);
    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Ada' } });
    fireEvent.change(screen.getByLabelText('Subject'), { target: { value: 'Hi' } });
    fireEvent.change(screen.getByLabelText('Message'), { target: { value: 'hello' } });
    fireEvent.submit(screen.getByLabelText('Message').closest('form')!);
    await waitFor(() => expect(fetchMock).toHaveBeenCalled());
    expect(String(fetchMock.mock.calls[0][1] && (fetchMock.mock.calls[0][1] as RequestInit).body)).not.toContain('+234');
  });
});

describe('adapters subpath', () => {
  it('exports both helpers', () => {
    expect(createWebhookTransport).toBeTypeOf('function');
    expect(createOpenAICompatibleAI).toBeTypeOf('function');
  });
});
