import { useCallback, useEffect, useMemo, useState } from 'react';
import { WhatsAppChat, WhatsAppWidgetProvider } from '../../src/index.js';
import { CodePanel } from './CodePanel';
import { Controls } from './Controls';
import { AGENTS, DEFAULTS, PRESETS, simulatedHours, type PlaygroundConfig } from './config';
import { createMockTransport, mockAI } from './mock';
import { describeHandoff, Stage, type HandoffPreview } from './Stage';

const SESSION_KEY = 'wcr:session:playground';

/** `?preset=agents` opens the playground with that preset applied, so a setup can be shared as a link. */
function initialConfig(): PlaygroundConfig {
  const id = new URLSearchParams(window.location.search).get('preset');
  return PRESETS.find((preset) => preset.id === id)?.config ?? DEFAULTS;
}

export function App() {
  const [config, setConfig] = useState<PlaygroundConfig>(initialConfig);
  const [nonce, setNonce] = useState(0);
  const [handoff, setHandoff] = useState<HandoffPreview>();
  const transport = useMemo(() => createMockTransport(), [nonce]); // eslint-disable-line react-hooks/exhaustive-deps

  // Never open a real WhatsApp chat from a demo: show what would have opened instead.
  useEffect(() => {
    const original = window.open;
    window.open = ((url?: string | URL) => {
      const preview = describeHandoff(String(url));
      if (preview) setHandoff(preview);
      else if (url) original.call(window, url, '_blank', 'noopener,noreferrer');
      return null;
    }) as typeof window.open;
    return () => { window.open = original; };
  }, []);

  const apply = useCallback((next: PlaygroundConfig) => {
    sessionStorage.removeItem(SESSION_KEY);
    setHandoff(undefined);
    setConfig(next);
    setNonce((n) => n + 1);
  }, []);

  const change = useCallback((patch: Partial<PlaygroundConfig>) => setConfig((current) => ({ ...current, ...patch })), []);
  const hours = useMemo(() => (config.hoursEnabled ? simulatedHours(config.simulateOffline) : undefined), [config.hoursEnabled, config.simulateOffline]);

  return (
    <WhatsAppWidgetProvider>
      <header className="topbar">
        <div>
          <h1>Widget playground</h1>
          <p>Change a setting, try the widget, copy the code.</p>
        </div>
        <nav aria-label="Project links">
          <a href="https://github.com/mcdavidobioha/whatsapp-chat-widget-react-typescript/wiki">Docs</a>
          <a href="https://www.npmjs.com/package/whatsapp-chat-widget-react">npm</a>
          <a href="https://github.com/mcdavidobioha/whatsapp-chat-widget-react-typescript">GitHub</a>
        </nav>
      </header>
      <main className="layout">
        <aside className="left" aria-label="Controls">
          <Controls config={config} onChange={change} onPreset={apply} />
        </aside>
        <div className="right">
          <Stage handoff={handoff} onDismiss={() => setHandoff(undefined)}>
            <WhatsAppChat
              key={nonce}
              widgetId="playground"
              defaultOpen
              phoneNumber={config.multiAgent ? undefined : config.phoneNumber}
              agents={config.multiAgent ? AGENTS : undefined}
              title={config.title.trim() || undefined}
              greeting={config.greeting.trim() || undefined}
              position={config.position === 'left' ? 'bottom-left' : 'bottom-right'}
              submitLabel="Send message"
              variant={config.variant}
              size={config.size}
              theme={config.theme}
              dir={config.dir}
              showNotificationDot={config.showNotificationDot}
              includePageContext={config.includePageContext}
              businessHours={hours}
              transport={config.transport === 'live' ? transport : 'handoff'}
              ai={config.enableAI ? mockAI : undefined}
            />
          </Stage>
          <CodePanel config={config} onReset={() => apply(DEFAULTS)} />
        </div>
      </main>
      <footer className="footer-note">
        The chat, the AI and the replies on this page are simulated in your browser. Nothing is sent anywhere, and no real WhatsApp chat is opened.
      </footer>
    </WhatsAppWidgetProvider>
  );
}
