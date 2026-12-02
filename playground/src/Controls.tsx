import { buildPageContext, useWhatsAppWidget } from '../../src/index.js';
import { DEFAULTS, PRESETS, type PlaygroundConfig } from './config';
import { Section, Segmented, Switch, TextField } from './ui';

interface ControlsProps {
  config: PlaygroundConfig;
  onChange: (patch: Partial<PlaygroundConfig>) => void;
  onPreset: (config: PlaygroundConfig) => void;
}

const sameConfig = (a: PlaygroundConfig, b: PlaygroundConfig) => JSON.stringify(a) === JSON.stringify(b);

export function Controls({ config, onChange, onPreset }: ControlsProps) {
  const widget = useWhatsAppWidget();
  const footer = config.includePageContext ? buildPageContext(true)?.text : undefined;

  return (
    <div className="controls">
      <Section title="Start from a preset">
        <div className="presets" role="group" aria-label="Presets">
          {PRESETS.map((preset) => (
            <button key={preset.id} type="button" className="preset" aria-pressed={sameConfig(config, preset.config)} onClick={() => onPreset(preset.config)}>
              <strong>{preset.name}</strong>
              <span>{preset.blurb}</span>
            </button>
          ))}
        </div>
      </Section>

      <Section title="Basics">
        <TextField label="Phone number" value={config.phoneNumber} disabled={config.multiAgent}
          hint={config.multiAgent ? 'Each agent has their own number.' : 'International format, e.g. +15550100123.'}
          onChange={(phoneNumber) => onChange({ phoneNumber })} />
        <TextField label="Account name (title)" value={config.title} placeholder={DEFAULTS.title} onChange={(title) => onChange({ title })} />
        <TextField label="Welcome message (greeting bubble)" value={config.greeting} placeholder="Chat with us 👋" onChange={(greeting) => onChange({ greeting })} />
        <Segmented legend="Position" value={config.position} onChange={(position) => onChange({ position })}
          options={[{ value: 'right', label: 'Right' }, { value: 'left', label: 'Left' }]} />
        <Segmented legend="Launcher style" value={config.variant} onChange={(variant) => onChange({ variant })}
          options={[{ value: 'pill', label: 'Icon + label' }, { value: 'icon', label: 'Icon only' }]} />
        <Segmented legend="Launcher size" value={config.size} onChange={(size) => onChange({ size })}
          options={[{ value: 'sm', label: 'Small' }, { value: 'md', label: 'Medium' }, { value: 'lg', label: 'Large' }]} />
        <Segmented legend="Theme" value={config.theme} onChange={(theme) => onChange({ theme })}
          options={[{ value: 'green', label: 'Green' }, { value: 'auto', label: 'Auto' }, { value: 'light', label: 'Light' }, { value: 'dark', label: 'Dark' }]} />
        <Segmented legend="Direction" value={config.dir} onChange={(dir) => onChange({ dir })}
          options={[{ value: 'auto', label: 'Auto' }, { value: 'ltr', label: 'LTR' }, { value: 'rtl', label: 'RTL' }]} />
        <Switch label="Notification dot" checked={config.showNotificationDot} onChange={(showNotificationDot) => onChange({ showNotificationDot })} />
        <Switch label="Include page context" checked={config.includePageContext} onChange={(includePageContext) => onChange({ includePageContext })}
          hint={footer ? <>Added to the message:<pre className="footer">{footer}</pre></> : 'Adds the page title, URL and UTM source to the message.'} />
      </Section>

      <Section title="Team and hours">
        <Switch label="Two agents: Sales and Tech Support" checked={config.multiAgent} onChange={(multiAgent) => onChange({ multiAgent })}
          hint="Shows a picker. The chat opens with the selected agent's number." />
        <Switch label="Business hours" checked={config.hoursEnabled}
          onChange={(hoursEnabled) => onChange({ hoursEnabled, simulateOffline: hoursEnabled && config.simulateOffline })}
          hint="Shows an Online or Offline status." />
        <Switch label="Simulate offline hours" checked={config.simulateOffline} disabled={!config.hoursEnabled}
          onChange={(simulateOffline) => onChange({ simulateOffline })}
          hint="Preview the offline badge and notice without changing your clock." />
      </Section>

      <Section title="Conversation">
        <Segmented legend="Transport" value={config.transport} onChange={(transport) => onChange({ transport })}
          options={[{ value: 'handoff', label: 'WhatsApp handoff' }, { value: 'live', label: 'Live chat' }]} />
        <p className="hint flush">
          {config.transport === 'live'
            ? 'Chat inside the widget. A mock agent replies 1.2 seconds after each message.'
            : 'Opens WhatsApp with the draft. Here it shows a preview instead of leaving the page.'}
        </p>
        <Switch label="Simulated AI" checked={config.enableAI} onChange={(enableAI) => onChange({ enableAI })}
          hint={<>Adds <b>Polish with AI</b> (type 10+ characters). Submit &ldquo;price&rdquo; or &ldquo;bug&rdquo; to see routing, or &ldquo;refund&rdquo; or &ldquo;opening hours&rdquo; for an instant reply. No key, no network.</>} />
      </Section>

      <Section title="Control it from code">
        <div className="actions">
          <button type="button" className="button primary" onClick={() => widget.openWithDraft({
            subject: 'Enterprise Plan Inquiry',
            message: 'Hi, I would like to know more about the Enterprise plan.',
            agentId: config.multiAgent ? 'sales' : undefined,
          })}>
            Test openWithDraft()
          </button>
          <button type="button" className="button" onClick={widget.toggle}>toggle()</button>
        </div>
        <p className="hint flush" role="status">useWhatsAppWidget().isOpen is <code>{String(widget.isOpen)}</code></p>
      </Section>
    </div>
  );
}
