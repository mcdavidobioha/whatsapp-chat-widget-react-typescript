import { readFileSync, writeFileSync } from 'node:fs';
import ts from 'typescript';

const file = new URL('../src/WhatsAppChat.tsx', import.meta.url);
const source = ts.createSourceFile('WhatsAppChat.tsx', readFileSync(file, 'utf8'), ts.ScriptTarget.ES2022, true, ts.ScriptKind.TSX);
const iface = source.statements.find((n) => ts.isInterfaceDeclaration(n) && n.name.text === 'WhatsAppChatProps');

const props = iface.members.filter(ts.isPropertySignature).map((member) => {
  const tags = Object.fromEntries(ts.getJSDocTags(member).map((t) => [t.tagName.text, typeof t.comment === 'string' ? t.comment : ts.getTextOfJSDocComment(t.comment) ?? '']));
  const doc = ts.getJSDocCommentsAndTags(member).find(ts.isJSDoc);
  const description = (typeof doc?.comment === 'string' ? doc.comment : ts.getTextOfJSDocComment(doc?.comment) ?? '').trim();
  const entry = {
    name: member.name.getText(source),
    type: member.type.getText(source).replace(/\s+/g, ' '),
    required: !member.questionToken,
    description,
  };
  if ('default' in tags) entry.default = tags.default.trim();
  if ('example' in tags) entry.example = tags.example.trim();
  if ('deprecated' in tags) entry.deprecated = true;
  return entry;
});

writeFileSync(
  new URL('../props.schema.json', import.meta.url),
  `${JSON.stringify({ component: 'WhatsAppChat', package: 'whatsapp-chat-widget-react', props }, null, 2)}\n`,
);
