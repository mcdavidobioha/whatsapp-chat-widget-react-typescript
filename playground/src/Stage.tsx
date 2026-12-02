import { useEffect, useState } from 'react';

export interface HandoffPreview {
  url: string;
  number: string;
  text: string;
}

/** Turns a wa.me URL into something readable. */
export function describeHandoff(url: string): HandoffPreview | undefined {
  try {
    const parsed = new URL(url);
    if (parsed.hostname !== 'wa.me') return undefined;
    return { url, number: `+${parsed.pathname.slice(1)}`, text: parsed.searchParams.get('text') ?? '' };
  } catch (error) {
    return undefined;
  }
}

const PLANS = [
  { name: 'Starter', price: '$0', note: 'For trying things out', features: ['1 project', 'Community help'] },
  { name: 'Team', price: '$29', note: 'per month', features: ['Unlimited projects', 'Email support', 'Shared workspaces'] },
  { name: 'Enterprise', price: 'Custom', note: 'Talk to us', features: ['SSO and audit log', 'Dedicated manager', 'Custom contracts'] },
];

interface StageProps {
  children: React.ReactNode;
  handoff: HandoffPreview | undefined;
  onDismiss: () => void;
}

/** A mock landing page. The transform makes the widget's `position: fixed` stay inside this box. */
export function Stage({ children, handoff, onDismiss }: StageProps) {
  const [href, setHref] = useState(window.location.href);
  useEffect(() => setHref(window.location.href), []);
  const shown = href.replace(/^https?:\/\//, '');

  return (
    <div className="browser">
      <div className="browser-bar">
        <span className="dots" aria-hidden="true"><i /><i /><i /></span>
        <span className="url" title="The widget reads this page's real URL, so the UTM values below are what it adds to a message.">{shown}</span>
      </div>
      <div className="stage">
        <div className="site">
          <header className="site-nav">
            <strong>Acme Studio</strong>
            <nav aria-label="Example site">
              <a href="#plans" onClick={(event) => event.preventDefault()}>Work</a>
              <a href="#plans" onClick={(event) => event.preventDefault()}>Pricing</a>
              <a href="#plans" onClick={(event) => event.preventDefault()}>Contact</a>
            </nav>
          </header>
          <section className="site-hero">
            <p className="eyebrow">An example landing page</p>
            <h2>Furniture made to last, built around your space.</h2>
            <p>This is a stand-in for your site. The chat widget floats in the corner, exactly as it would on yours.</p>
          </section>
          <section className="plans" id="plans" aria-label="Plans">
            {PLANS.map((plan) => (
              <article key={plan.name}>
                <h3>{plan.name}</h3>
                <p className="price">{plan.price} <span>{plan.note}</span></p>
                <ul>{plan.features.map((feature) => <li key={feature}>{feature}</li>)}</ul>
              </article>
            ))}
          </section>
        </div>

        {handoff && (
          <aside className="handoff" role="status">
            <button type="button" className="handoff-close" aria-label="Dismiss preview" onClick={onDismiss}>×</button>
            <p className="handoff-title">WhatsApp would open here</p>
            <p className="handoff-meta">To <b>{handoff.number}</b> in a new tab, with this draft ready to send:</p>
            <pre>{handoff.text}</pre>
          </aside>
        )}
        {children}
      </div>
    </div>
  );
}
