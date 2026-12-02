import type { FormattedSubmission, IncomingMessage, WhatsAppTransportAdapter } from '../core/types.js';

export interface WebhookTransportOptions {
  /** Receives each visitor message as a JSON POST (a `FormattedSubmission`). Respond with `{ "messageId": "..." }` if you can. */
  sendUrl: string;
  /** Polled with GET for replies: a JSON array, or `{ "messages": [...] }`, of `{ id, text, sender?, timestamp? }`. */
  pollUrl?: string;
  /** How often to poll. @default 3000 */
  pollIntervalMs?: number;
  /** Extra headers on every request, for example an `Authorization` header. */
  headers?: Record<string, string>;
}

/**
 * A live-chat transport for any HTTP endpoint: n8n, Make, Zapier, or a proxy in front of the WhatsApp Cloud API.
 * Create it once, outside your component, so the same object is passed on every render.
 */
export function createWebhookTransport(options: WebhookTransportOptions): WhatsAppTransportAdapter {
  const headers = { 'Content-Type': 'application/json', ...options.headers };
  const { pollUrl } = options;

  const transport: WhatsAppTransportAdapter = {
    mode: 'live',
    async sendMessage(payload: FormattedSubmission) {
      const response = await fetch(options.sendUrl, { method: 'POST', headers, body: JSON.stringify(payload) });
      if (!response.ok) throw new Error(`Send failed (${response.status})`);
      let data: { messageId?: unknown; id?: unknown; status?: unknown } = {};
      try { data = await response.json(); } catch (error) { /* an empty body is fine */ }
      const id = typeof data.messageId === 'string' ? data.messageId : typeof data.id === 'string' ? data.id : undefined;
      return id ? { messageId: id, status: data.status === 'delivered' ? 'delivered' : 'sent' } : { status: data.status === 'delivered' ? 'delivered' : 'sent' };
    },
  };

  if (pollUrl) {
    transport.subscribe = (onIncoming, context) => {
      const seen = new Set<string>();
      let since = 0;
      let stopped = false;
      let busy = false;

      const tick = async () => {
        if (stopped || busy || (typeof document !== 'undefined' && document.hidden)) return;
        busy = true;
        try {
          const params = `since=${since}${context ? `&session=${encodeURIComponent(context.sessionId)}` : ''}`;
          const response = await fetch(`${pollUrl}${pollUrl.includes('?') ? '&' : '?'}${params}`, { headers });
          if (!response.ok) return;
          const data = await response.json();
          const list: unknown[] = Array.isArray(data) ? data : Array.isArray(data?.messages) ? data.messages : [];
          for (const item of list) {
            const m = item as Partial<IncomingMessage>;
            if (stopped || typeof m.id !== 'string' || typeof m.text !== 'string' || seen.has(m.id)) continue;
            seen.add(m.id);
            const timestamp = typeof m.timestamp === 'number' ? m.timestamp : Date.now();
            since = Math.max(since, timestamp);
            onIncoming({ id: m.id, text: m.text, sender: m.sender === 'system' ? 'system' : 'agent', timestamp });
          }
        } catch (error) {
          // Try again on the next tick.
        } finally {
          busy = false;
        }
      };

      const timer = setInterval(tick, options.pollIntervalMs ?? 3000);
      void tick();
      return () => { stopped = true; clearInterval(timer); };
    };
  }
  return transport;
}
