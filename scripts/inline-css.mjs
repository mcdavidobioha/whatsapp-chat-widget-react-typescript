import { readFileSync, writeFileSync } from 'node:fs';

const css = readFileSync(new URL('../src/styles.css', import.meta.url), 'utf8');
writeFileSync(
  new URL('../src/styles.generated.ts', import.meta.url),
  `// Generated from styles.css by scripts/inline-css.mjs. Do not edit.\nexport const widgetCss = ${JSON.stringify(css)};\n`,
);
