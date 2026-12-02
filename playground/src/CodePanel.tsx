import { useEffect, useMemo, useRef, useState } from 'react';
import { highlight, htmlCode, reactCode } from './codegen';
import type { PlaygroundConfig } from './config';

type Tab = 'react' | 'html';

async function copyText(text: string) {
  try {
    await navigator.clipboard.writeText(text);
  } catch (error) {
    const area = document.createElement('textarea');
    area.value = text;
    area.style.position = 'fixed';
    area.style.opacity = '0';
    document.body.append(area);
    area.select();
    document.execCommand('copy');
    area.remove();
  }
}

export function CodePanel({ config, onReset }: { config: PlaygroundConfig; onReset: () => void }) {
  const [tab, setTab] = useState<Tab>('react');
  const [copied, setCopied] = useState(false);
  const timer = useRef<number>(undefined);
  const code = useMemo(() => (tab === 'react' ? reactCode(config) : htmlCode(config)), [tab, config]);
  const html = useMemo(() => highlight(code), [code]);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  async function copy() {
    await copyText(code);
    setCopied(true);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setCopied(false), 1800);
  }

  return (
    <section className="code" aria-label="Generated code">
      <div className="code-bar">
        <div className="tabs" role="tablist" aria-label="Code format">
          <button role="tab" id="tab-react" aria-selected={tab === 'react'} aria-controls="code-view" onClick={() => setTab('react')}>React TSX</button>
          <button role="tab" id="tab-html" aria-selected={tab === 'html'} aria-controls="code-view" onClick={() => setTab('html')}>HTML &lt;script&gt;</button>
        </div>
        <div className="code-actions">
          <button type="button" className="button ghost" onClick={onReset}>Reset defaults</button>
          <button type="button" className="button primary" onClick={copy}>{copied ? 'Copied!' : 'Copy code'}</button>
        </div>
      </div>
      <pre id="code-view" role="tabpanel" aria-labelledby={`tab-${tab}`} tabIndex={0}><code dangerouslySetInnerHTML={{ __html: html }} /></pre>
      <p className="sr-only" role="status">{copied ? 'Code copied to the clipboard' : ''}</p>
      <p className="code-note">
        {tab === 'html' && config.transport === 'live'
          ? 'Live chat is React-only for now, so the HTML snippet opens WhatsApp instead.'
          : 'Only settings that differ from the defaults are shown.'}
      </p>
    </section>
  );
}
