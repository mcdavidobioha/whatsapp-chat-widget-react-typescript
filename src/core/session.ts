/** A message in the live conversation as shown to the visitor. */
export interface ThreadMessage {
  id: string;
  text: string;
  sender: 'visitor' | 'agent' | 'system';
  timestamp: number;
  status?: 'sending' | 'sent' | 'delivered' | 'failed';
}

export interface LiveSession {
  id: string;
  name: string;
  subject: string;
  agentId?: string;
  thread: ThreadMessage[];
}

const key = (widgetId: string) => `wcr:session:${widgetId}`;

export function randomId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

/** Read a saved conversation. Anything still "sending" when the page unloaded is shown as failed so it can be retried. */
export function loadSession(widgetId: string): LiveSession | null {
  try {
    const raw = sessionStorage.getItem(key(widgetId));
    if (!raw) return null;
    const data = JSON.parse(raw) as LiveSession;
    if (!data || typeof data.id !== 'string' || !Array.isArray(data.thread)) return null;
    return { ...data, thread: data.thread.map((m) => (m.status === 'sending' ? { ...m, status: 'failed' as const } : m)) };
  } catch (error) {
    return null;
  }
}

export function saveSession(widgetId: string, session: LiveSession | null): void {
  try {
    if (session) sessionStorage.setItem(key(widgetId), JSON.stringify(session));
    else sessionStorage.removeItem(key(widgetId));
  } catch (error) {
    // Storage can be full or blocked; the chat still works without persistence.
  }
}

/** The conversation as plain text, for handing it off to WhatsApp. */
export function formatTranscript(thread: ThreadMessage[], names: { visitor: string; agent: string }): string {
  return thread
    .filter((m) => m.sender !== 'system' && m.status !== 'failed')
    .map((m) => `${m.sender === 'visitor' ? names.visitor : names.agent}: ${m.text}`)
    .join('\n');
}
