/** Everything the controls can change. */
export interface PlaygroundConfig {
  phoneNumber: string;
  title: string;
  greeting: string;
  position: 'right' | 'left';
  variant: 'pill' | 'icon';
  size: 'sm' | 'md' | 'lg';
  theme: 'green' | 'auto' | 'light' | 'dark';
  dir: 'auto' | 'ltr' | 'rtl';
  showNotificationDot: boolean;
  includePageContext: boolean;
  hoursEnabled: boolean;
  simulateOffline: boolean;
  multiAgent: boolean;
  transport: 'handoff' | 'live';
  enableAI: boolean;
}

/** The widget's own defaults. The code generator only prints what differs from these. */
export const DEFAULTS: PlaygroundConfig = {
  phoneNumber: '+15550100123',
  title: 'Contact us',
  greeting: '',
  position: 'right',
  variant: 'pill',
  size: 'md',
  theme: 'green',
  dir: 'auto',
  showNotificationDot: false,
  includePageContext: false,
  hoursEnabled: false,
  simulateOffline: false,
  multiAgent: false,
  transport: 'handoff',
  enableAI: false,
};

export interface Preset {
  id: string;
  name: string;
  blurb: string;
  config: PlaygroundConfig;
}

export const PRESETS: Preset[] = [
  {
    id: 'minimal',
    name: 'Minimal form-first',
    blurb: 'One number, the plain form, opens WhatsApp.',
    config: { ...DEFAULTS },
  },
  {
    id: 'agents',
    name: 'Multi-agent + hours',
    blurb: 'Sales and Support picker with online status.',
    config: { ...DEFAULTS, title: 'Talk to the team', multiAgent: true, hoursEnabled: true, includePageContext: true, showNotificationDot: true },
  },
  {
    id: 'ai-live',
    name: 'AI triage + live chat',
    blurb: 'Simulated AI routing and a two-way thread.',
    config: {
      ...DEFAULTS, title: 'Chat with Acme', greeting: 'Questions? Ask us here.', multiAgent: true, transport: 'live', enableAI: true,
      hoursEnabled: true, includePageContext: true,
    },
  },
];

export const AGENTS = [
  { id: 'sales', name: 'Sales', role: 'Pricing and quotes', phoneNumber: '+15550100111' },
  { id: 'support', name: 'Tech Support', role: 'Bugs and account help', phoneNumber: '+15550100122' },
];

const everyDay = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];

/** Always-open or always-closed hours, so the offline state can be previewed without touching the system clock. */
export function simulatedHours(offline: boolean) {
  return {
    timezone: 'UTC',
    schedule: offline ? {} : Object.fromEntries(everyDay.map((day) => [day, ['00:00', '24:00'] as [string, string]])),
    offlineMessage: "We're offline right now. Leave a message and we'll reply at 9am.",
  };
}
