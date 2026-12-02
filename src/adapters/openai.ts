import type { AgentConfig, PageContext, WhatsAppAIConfig } from '../core/types.js';

export interface OpenAICompatibleOptions {
  /**
   * Full URL of a `/v1/chat/completions` endpoint.
   *
   * SECURITY: point this at YOUR OWN backend proxy or an AI gateway (Cloudflare AI Gateway, LiteLLM, OpenRouter behind
   * your server), never at `https://api.openai.com` or `https://api.anthropic.com`. Anything in a browser, including a key
   * in `headers`, is visible to every visitor in the network tab, and can be copied and billed to you.
   * See docs/ai-and-webhooks.md for copy-paste proxies.
   */
  endpoint: string;
  /** Model name sent in the request body, for example `gpt-4.1-mini` or `llama3.1`. */
  model: string;
  /** Extra request headers. Do not put a provider API key here; add it in your proxy. */
  headers?: Record<string, string>;
  /**
   * Instructions for the model. For polishing it replaces the default ("rewrite clearly and politely, keep the meaning and
   * language"). For routing it is added as business context before the fixed JSON instructions, so put your opening hours,
   * prices or FAQ answers here to enable instant replies.
   */
  systemPrompt?: string;
  /** Also classify each message to pick an agent and, for simple questions, write an instant reply. @default false */
  enableRouting?: boolean;
}

const POLISH_PROMPT = 'You rewrite a visitor\'s message so it is clear, polite and concise. Keep their meaning, facts and language. Do not add information. Reply with the rewritten message only.';

const ROUTING_PROMPT = `You triage messages sent through a website contact form.
Reply with one JSON object and nothing else, in this shape:
{"suggestedAgentId": string | null, "instantReply": string | null, "refinedMessage": string | null}
- suggestedAgentId: the id of the best agent for the message, chosen only from the agents provided, or null.
- instantReply: a short answer, only when the message is a simple question you can answer with certainty from the business context above. Otherwise null. Never guess prices, availability or policies.
- refinedMessage: the message rewritten clearly for the agent who will read it, or null to keep it as written.`;

const clean = (value: unknown) => (typeof value === 'string' && value.trim() ? value.trim() : undefined);

/**
 * Connect the widget's AI hooks to any OpenAI-compatible `/v1/chat/completions` endpoint: OpenAI, Claude through
 * OpenRouter or LiteLLM, Cloudflare AI Gateway, Groq, Ollama, or your own proxy. Uses `fetch` only.
 *
 * SECURITY WARNING: never put a provider API key in the browser. Point `endpoint` at your own server or an AI gateway
 * that adds the key, and rate limit it. Visitors can read every request the page makes.
 *
 * @example
 * const ai = createOpenAICompatibleAI({ endpoint: '/api/whatsapp-ai', model: 'gpt-4.1-mini', enableRouting: true });
 * <WhatsAppChat agents={agents} ai={ai} />
 */
export function createOpenAICompatibleAI(options: OpenAICompatibleOptions): WhatsAppAIConfig {
  async function complete(system: string, user: string): Promise<string> {
    const controller = typeof AbortController === 'function' ? new AbortController() : undefined;
    const timer = controller ? setTimeout(() => controller.abort(), 20000) : undefined;
    try {
      const response = await fetch(options.endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...options.headers },
        body: JSON.stringify({
          model: options.model,
          temperature: 0.3,
          messages: [{ role: 'system', content: system }, { role: 'user', content: user }],
        }),
        signal: controller ? controller.signal : undefined,
      });
      if (!response.ok) throw new Error(`AI request failed (${response.status})`);
      const data = await response.json();
      const content = data && data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content;
      if (typeof content !== 'string' || !content.trim()) throw new Error('AI response had no message content');
      return content.trim();
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  const ai: WhatsAppAIConfig = {
    polishMessage(draft: string, context: PageContext) {
      const where = context && context.title ? `\nThe visitor is on the page "${context.title}".` : '';
      return complete((options.systemPrompt || POLISH_PROMPT) + where, draft);
    },
  };

  if (options.enableRouting) {
    ai.routeAndTriage = async ({ name, subject, message, agents }) => {
      const list: AgentConfig[] = agents || [];
      const context = options.systemPrompt ? `${options.systemPrompt}\n\n` : '';
      const agentText = list.length
        ? `Agents:\n${list.map((agent) => `- ${agent.id}: ${agent.name}${agent.role ? ` (${agent.role})` : ''}`).join('\n')}`
        : 'Agents: none';
      const content = await complete(
        `${context}${ROUTING_PROMPT}`,
        `${agentText}\n\nName: ${name}\nSubject: ${subject}\nMessage: ${message}`,
      );
      // Models sometimes wrap JSON in code fences or prose; take the outermost object.
      const start = content.indexOf('{');
      const end = content.lastIndexOf('}');
      if (start < 0 || end <= start) throw new Error('AI routing response was not JSON');
      const parsed = JSON.parse(content.slice(start, end + 1));
      const id = clean(parsed.suggestedAgentId);
      const result: { suggestedAgentId?: string; instantReply?: string; refinedMessage?: string } = {};
      if (id && list.some((agent) => agent.id === id)) result.suggestedAgentId = id;
      const reply = clean(parsed.instantReply);
      if (reply) result.instantReply = reply;
      const refined = clean(parsed.refinedMessage);
      if (refined) result.refinedMessage = refined;
      return result;
    };
  }
  return ai;
}
