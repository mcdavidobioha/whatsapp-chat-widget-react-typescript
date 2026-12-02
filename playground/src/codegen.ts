import { DEFAULTS, type PlaygroundConfig } from './config';

export const CDN_URL = 'https://cdn.jsdelivr.net/npm/whatsapp-chat-widget-react@0.8.0/dist/standalone.global.js';

const POSITION: Record<PlaygroundConfig['position'], string> = { right: 'bottom-right', left: 'bottom-left' };

/** A JS string literal, single-quoted unless the text contains a single quote. */
const js = (text: string) => (text.includes("'") ? JSON.stringify(text) : `'${text}'`);

const AGENTS_LITERAL = (indent: string) => [
  '[',
  `${indent}  { id: 'sales', name: 'Sales', role: 'Pricing and quotes', phoneNumber: '+15550100111' },`,
  `${indent}  { id: 'support', name: 'Tech Support', role: 'Bugs and account help', phoneNumber: '+15550100122' },`,
  `${indent}]`,
].join('\n');

const HOURS_LITERAL = (indent: string) => [
  '{',
  `${indent}  timezone: 'Africa/Lagos',`,
  `${indent}  schedule: {`,
  `${indent}    mon: ['09:00', '17:00'],`,
  `${indent}    tue: ['09:00', '17:00'],`,
  `${indent}    wed: ['09:00', '17:00'],`,
  `${indent}    thu: ['09:00', '17:00'],`,
  `${indent}    fri: ['09:00', '17:00'],`,
  `${indent}  },`,
  `${indent}  offlineMessage: "We're offline right now. Leave a message and we'll reply at 9am.",`,
  `${indent}}`,
].join('\n');

const AI_OPTIONS = (indent: string) => [
  '{',
  `${indent}  endpoint: '/api/whatsapp-ai', // your own server route: never put an API key in the browser`,
  `${indent}  model: 'gpt-4.1-mini',`,
  `${indent}  enableRouting: true,`,
  `${indent}}`,
].join('\n');

const TRANSPORT_OPTIONS = (indent: string) => [
  '{',
  `${indent}  sendUrl: 'https://n8n.example.com/webhook/chat-send',`,
  `${indent}  pollUrl: 'https://n8n.example.com/webhook/chat-replies',`,
  `${indent}}`,
].join('\n');

/** The settings that differ from the widget's defaults, as simple name/value pairs. */
function changed(c: PlaygroundConfig) {
  const list: { key: string; value: string | boolean }[] = [];
  if (!c.multiAgent) list.push({ key: 'phoneNumber', value: c.phoneNumber });
  if (c.title !== DEFAULTS.title && c.title.trim()) list.push({ key: 'title', value: c.title });
  if (c.greeting.trim()) list.push({ key: 'greeting', value: c.greeting });
  if (c.position !== DEFAULTS.position) list.push({ key: 'position', value: POSITION[c.position] });
  if (c.variant !== DEFAULTS.variant) list.push({ key: 'variant', value: c.variant });
  if (c.size !== DEFAULTS.size) list.push({ key: 'size', value: c.size });
  if (c.theme !== DEFAULTS.theme) list.push({ key: 'theme', value: c.theme });
  if (c.dir !== DEFAULTS.dir) list.push({ key: 'dir', value: c.dir });
  if (c.showNotificationDot) list.push({ key: 'showNotificationDot', value: true });
  if (c.includePageContext) list.push({ key: 'includePageContext', value: true });
  return list;
}

export function reactCode(c: PlaygroundConfig): string {
  const live = c.transport === 'live';
  const adapters = [live && 'createWebhookTransport', c.enableAI && 'createOpenAICompatibleAI'].filter(Boolean);
  const lines: string[] = ["import { WhatsAppChat } from 'whatsapp-chat-widget-react';"];
  if (adapters.length) lines.push(`import { ${adapters.join(', ')} } from 'whatsapp-chat-widget-react/adapters';`);

  const decls: string[] = [];
  if (c.multiAgent) decls.push(`const agents = ${AGENTS_LITERAL('')};`);
  if (c.hoursEnabled) decls.push(`const businessHours = ${HOURS_LITERAL('')};`);
  if (live) decls.push(`const transport = createWebhookTransport(${TRANSPORT_OPTIONS('')});`);
  if (c.enableAI) decls.push(`const ai = createOpenAICompatibleAI(${AI_OPTIONS('')});`);
  if (decls.length) lines.push('', '// Create these once, outside your component.', decls.join('\n\n'));

  const attrs = changed(c).map(({ key, value }) => {
    if (value === true) return key;
    const text = String(value);
    return text.includes('"') ? `${key}={${js(text)}}` : `${key}="${text}"`;
  });
  if (c.multiAgent) attrs.push('agents={agents}');
  if (c.hoursEnabled) attrs.push('businessHours={businessHours}');
  if (live) attrs.push('transport={transport}', 'widgetId="support"');
  if (c.enableAI) attrs.push('ai={ai}');

  lines.push('', 'export function Chat() {');
  lines.push(attrs.length ? `  return (\n    <WhatsAppChat\n${attrs.map((a) => `      ${a}`).join('\n')}\n    />\n  );` : '  return <WhatsAppChat />;');
  lines.push('}');
  return lines.join('\n');
}

export function htmlCode(c: PlaygroundConfig): string {
  const live = c.transport === 'live';
  const settings = changed(c);
  const complex = c.multiAgent || c.hoursEnabled || c.enableAI;
  const note = live ? '<!-- Live chat (transport) is React-only for now: this snippet opens WhatsApp instead. -->\n' : '';

  if (!complex) {
    const attr = (key: string, value: string | boolean) => {
      const name = key === 'phoneNumber' ? 'data-phone' : `data-${key.replace(/[A-Z]/g, (ch) => `-${ch.toLowerCase()}`)}`;
      return `  ${name}="${value === true ? 'true' : String(value).replace(/"/g, '&quot;')}"`;
    };
    return `${note}<script\n  src="${CDN_URL}"\n${settings.map(({ key, value }) => attr(key, value)).join('\n')}\n  defer\n></script>`;
  }

  const entries = settings.map(({ key, value }) => `    ${key}: ${value === true ? 'true' : js(String(value))},`);
  if (c.multiAgent) entries.push(`    agents: ${AGENTS_LITERAL('    ')},`);
  if (c.hoursEnabled) entries.push(`    businessHours: ${HOURS_LITERAL('    ')},`);
  if (c.enableAI) entries.push(`    ai: WhatsAppChatWidget.createOpenAICompatibleAI(${AI_OPTIONS('    ')}),`);
  return `${note}<script src="${CDN_URL}"></script>\n<script>\n  WhatsAppChatWidget.init({\n${entries.join('\n')}\n  });\n</script>`;
}

// ---------- A tiny syntax highlighter (no dependencies) ----------

const escapeHtml = (text: string) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

const TOKEN = /(\/\/[^\n]*|<!--[\s\S]*?-->)|('(?:[^'\\\n]|\\.)*'|"(?:[^"\\\n]|\\.)*")|\b(import|from|const|export|function|return|true|false)\b|(<\/?[A-Za-z][\w.]*|\/?>)|\b([A-Za-z][\w-]*)(?==)/g;

/** Returns HTML with `<span class="tok-…">` wrappers. All text is escaped first. */
export function highlight(code: string): string {
  let out = '';
  let last = 0;
  for (const match of code.matchAll(TOKEN)) {
    const at = match.index ?? 0;
    out += escapeHtml(code.slice(last, at));
    const kind = match[1] ? 'c' : match[2] ? 's' : match[3] ? 'k' : match[4] ? 't' : 'a';
    out += `<span class="tok-${kind}">${escapeHtml(match[0])}</span>`;
    last = at + match[0].length;
  }
  return out + escapeHtml(code.slice(last));
}
