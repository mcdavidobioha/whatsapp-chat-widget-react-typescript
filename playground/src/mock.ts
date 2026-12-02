import type { IncomingMessage, WhatsAppAIConfig, WhatsAppTransportAdapter } from '../../src/index.js';

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

// ---------- Simulated live chat ----------

function replyFor(message: string, agentName: string) {
  const text = message.toLowerCase();
  if (/price|pricing|cost|quote|plan|enterprise/.test(text)) {
    return `Hi, this is ${agentName}. Our Team plan is $29 a month and Enterprise is custom. Want me to send a quote?`;
  }
  if (/bug|error|broken|crash|login|password/.test(text)) {
    return `Sorry about that. I'm ${agentName}. Can you tell me what you see on screen, and which browser you're using?`;
  }
  if (/hello|hi\b|hey/.test(text)) return `Hello! ${agentName} here. How can I help you today?`;
  return `Thanks for reaching out. I'm ${agentName}, and I've got your message. What's the best email to follow up on?`;
}

/** An in-memory adapter: sends succeed after a moment, and a realistic agent reply arrives 1.2 seconds after each message. */
export function createMockTransport(): WhatsAppTransportAdapter {
  let listener: ((message: IncomingMessage) => void) | undefined;
  let count = 0;
  return {
    mode: 'live',
    async sendMessage(payload) {
      const id = `mock-${++count}`;
      const agent = payload.selectedAgent ? payload.selectedAgent.name : 'Ada';
      setTimeout(() => {
        if (listener) listener({ id: `${id}-reply`, text: replyFor(payload.message, agent), sender: 'agent', timestamp: Date.now() });
      }, 1200);
      await sleep(350);
      return { messageId: id, status: 'delivered' };
    },
    subscribe(onIncoming) {
      listener = onIncoming;
      return () => { if (listener === onIncoming) listener = undefined; };
    },
  };
}

// ---------- Simulated AI ----------

const REPLACEMENTS: [RegExp, string][] = [
  [/\b(pls|plz)\b/gi, 'please'],
  [/\bu\b/gi, 'you'],
  [/\bur\b/gi, 'your'],
  [/\b(thx|thanx)\b/gi, 'thank you'],
  [/\basap\b/gi, 'as soon as possible'],
  [/\bcant\b/gi, "can't"],
  [/\bdont\b/gi, "don't"],
  [/\bwanna\b/gi, 'want to'],
  [/\bi\b/g, 'I'],
];

/** Cleans up rough text the way a real model would: fixes shorthand, adds punctuation and a greeting. */
export function polishText(draft: string) {
  let text = draft.trim().replace(/\s+/g, ' ');
  for (const [pattern, replacement] of REPLACEMENTS) text = text.replace(pattern, replacement);
  text = text.charAt(0).toUpperCase() + text.slice(1);
  if (!/[.!?]$/.test(text)) text += '.';
  return `Hello,\n\n${text}\n\nThank you.`.slice(0, 1000);
}

const FAQ: [RegExp, string][] = [
  [/hours|when are you open|opening/, "We're open Monday to Saturday, 9am to 5pm. Closed on Sundays."],
  [/refund|money back/, 'Yes. You can get a full refund within 30 days, no questions asked.'],
  [/shipping|delivery|deliver/, 'Delivery takes 3 to 5 working days. Orders over $50 ship free.'],
];

/** Pretends to be a model: polishes text, routes by keyword, and answers a few FAQs. No network, no key. */
export const mockAI: WhatsAppAIConfig = {
  async polishMessage(draft) {
    await sleep(600);
    return polishText(draft);
  },
  async routeAndTriage({ subject, message, agents }) {
    await sleep(500);
    const text = `${subject} ${message}`.toLowerCase();
    const faq = FAQ.find(([pattern]) => pattern.test(text));
    if (faq) return { instantReply: faq[1] };
    if (!agents || !agents.length) return {};
    if (/price|pricing|cost|quote|plan|buy|demo|enterprise|discount/.test(text) && agents.some((a) => a.id === 'sales')) {
      return { suggestedAgentId: 'sales' };
    }
    if (/bug|error|broken|crash|login|password|not working|issue|help/.test(text) && agents.some((a) => a.id === 'support')) {
      return { suggestedAgentId: 'support' };
    }
    return {};
  },
};
