import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { WhatsAppChat, type WhatsAppAIConfig } from '../../src/index.js';
import './stage.css';

// A fixed rewrite so the recording is identical on every run.
const POLISHED = 'Hi Tech Support, my API key stopped working after my recent plan upgrade (Order #4821). Could you help me resolve this?';
const ai: WhatsAppAIConfig = {
  async polishMessage() {
    await new Promise((resolve) => setTimeout(resolve, 500));
    return POLISHED;
  },
};

const agents = [
  { id: 'sales', name: 'Ada', role: 'Sales', phoneNumber: '+15550100111' },
  { id: 'support', name: 'Tunde', role: 'Tech Support', phoneNumber: '+15550100122' },
];

const plans = [
  { name: 'Starter', price: '$0', note: 'For side projects', items: ['3 projects', 'Community support'] },
  { name: 'Team', price: '$29', note: 'per seat, monthly', items: ['Unlimited projects', 'API access', 'Email support'], featured: true },
  { name: 'Scale', price: '$99', note: 'per seat, monthly', items: ['SSO and audit log', 'Priority support', 'Custom contracts'] },
];

/** Instead of opening a real WhatsApp tab, show what would be sent. */
function useHandoffPreview() {
  const [text, setText] = useState<string>();
  useEffect(() => {
    const original = window.open;
    window.open = ((url?: string | URL) => {
      try {
        const parsed = new URL(String(url));
        if (parsed.hostname === 'wa.me') { setText(parsed.searchParams.get('text') ?? ''); return null; }
      } catch (error) { /* not a URL we know: fall through */ }
      return original.call(window, url, '_blank', 'noopener,noreferrer');
    }) as typeof window.open;
    return () => { window.open = original; };
  }, []);
  return text;
}

function App() {
  const handoff = useHandoffPreview();
  return (
    <div className="browser">
      <div className="bar">
        <span className="dots"><i /><i /><i /></span>
        <span className="url">acme.cloud/pricing</span>
      </div>
      <div className="page">
        <header><strong>Acme Cloud</strong><nav><span>Product</span><span>Docs</span><span>Pricing</span><span>Sign in</span></nav></header>
        <section className="hero">
          <p className="eyebrow">Pricing and plans</p>
          <h1>Simple pricing that scales with your team</h1>
        </section>
        <section className="plans">
          {plans.map((plan) => (
            <article key={plan.name} className={plan.featured ? 'featured' : undefined}>
              <h2>{plan.name}</h2>
              <p className="price">{plan.price}<span>{plan.note}</span></p>
              <ul>{plan.items.map((item) => <li key={item}>{item}</li>)}</ul>
            </article>
          ))}
        </section>

        {handoff !== undefined && (
          <aside className="handoff" aria-label="WhatsApp handoff preview">
            <p className="handoff-label">WhatsApp Handoff Preview</p>
            <p className="handoff-to">Opens wa.me/15550100122 with this message ready to send</p>
            <div className="bubble"><pre>{handoff}</pre></div>
          </aside>
        )}

        <WhatsAppChat
          agents={agents}
          theme="light"
          title="Chat with Acme"
          greeting="Need help? Start a chat"
          showNotificationDot
          includePageContext
          submitLabel="Start WhatsApp Chat"
          ai={ai}
        />
      </div>
    </div>
  );
}

createRoot(document.getElementById('root')!).render(<App />);
