import { readFileSync, writeFileSync } from 'node:fs';
import { transform } from 'lightningcss';

// src/styles.css stays readable (and is what `whatsapp-chat-widget-react/styles.css` ships).
// The copy inlined into the JS bundles is minified to keep both bundles small.
const source = readFileSync(new URL('../src/styles.css', import.meta.url));
const { code } = transform({ filename: 'styles.css', code: source, minify: true });
writeFileSync(
  new URL('../src/styles.generated.ts', import.meta.url),
  `// Generated from styles.css by scripts/inline-css.mjs. Do not edit.\nexport const widgetCss = ${JSON.stringify(code.toString())};\n`,
);
