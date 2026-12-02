import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { WhatsAppChat, matchesPath } from '../src/index.js';

const phoneNumber = '+12025550123';
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  window.history.pushState({}, '', '/');
});

function fill(label: string, value: string) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
}

describe('launcher', () => {
  it('shows the label with the icon by default and only an accessible label in the icon variant', () => {
    const { rerender } = render(<WhatsAppChat phoneNumber={phoneNumber} />);
    const button = screen.getByRole('button', { name: 'Chat on WhatsApp' });
    expect(button.querySelector('svg')).not.toBeNull();
    expect(button.getAttribute('data-variant')).toBe('pill');
    rerender(<WhatsAppChat phoneNumber={phoneNumber} variant="icon" />);
    expect(screen.getByRole('button', { name: 'Chat on WhatsApp' }).getAttribute('data-variant')).toBe('icon');
  });

  it('opens and closes the form, restoring focus to the launcher', () => {
    const onOpen = vi.fn();
    const onClose = vi.fn();
    render(<WhatsAppChat phoneNumber={phoneNumber} onOpen={onOpen} onClose={onClose} />);
    const launcher = screen.getByRole('button', { name: 'Chat on WhatsApp' });
    fireEvent.click(launcher);
    expect(launcher.getAttribute('aria-expanded')).toBe('true');
    expect(onOpen).toHaveBeenCalledTimes(1);
    fireEvent.keyDown(screen.getByLabelText('Name'), { key: 'Escape' });
    expect(launcher.getAttribute('aria-expanded')).toBe('false');
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(document.activeElement).toBe(launcher);
  });

  it('injects its styles once', () => {
    render(<WhatsAppChat phoneNumber={phoneNumber} />);
    render(<WhatsAppChat phoneNumber={phoneNumber} />);
    expect(document.querySelectorAll('#wcr-widget-styles')).toHaveLength(1);
  });
});

describe('form', () => {
  it('opens WhatsApp with the template output and reports the details', () => {
    const open = vi.spyOn(window, 'open').mockReturnValue(null);
    const onSend = vi.fn();
    render(<WhatsAppChat phoneNumber={phoneNumber} defaultOpen onSend={onSend}
      messageTemplate={(d) => `${d.name} | ${d.subject} | ${d.message}`} />);
    fill('Name', 'Ada');
    fill('Subject', 'Order');
    fill('Message', 'Hello');
    fireEvent.submit(screen.getByRole('button', { name: 'Open in WhatsApp' }).closest('form')!);
    expect(onSend).toHaveBeenCalledWith({ name: 'Ada', subject: 'Order', message: 'Hello' });
    const url = new URL(String(open.mock.calls[0][0]));
    expect(url.pathname).toBe('/12025550123');
    expect(url.searchParams.get('text')).toBe('Ada | Order | Hello');
  });

  it('hides fields and only requires the visible ones', () => {
    const open = vi.spyOn(window, 'open').mockReturnValue(null);
    render(<WhatsAppChat phoneNumber={phoneNumber} defaultOpen fields={{ name: false, subject: false }} />);
    expect(screen.queryByLabelText('Name')).toBeNull();
    expect(screen.queryByLabelText('Subject')).toBeNull();
    fill('Message', 'Just this');
    fireEvent.submit(screen.getByLabelText('Message').closest('form')!);
    expect(new URL(String(open.mock.calls[0][0])).searchParams.get('text')).toBe('Just this');
  });

  it('shows the error and does not open WhatsApp when a field is empty', () => {
    const open = vi.spyOn(window, 'open').mockReturnValue(null);
    render(<WhatsAppChat phoneNumber={phoneNumber} defaultOpen />);
    fill('Name', 'Ada');
    fireEvent.submit(screen.getByLabelText('Name').closest('form')!);
    expect(screen.getByRole('alert').textContent).toBe('Please fill in every field.');
    expect(open).not.toHaveBeenCalled();
  });

  it('disables sending for an invalid phone number', () => {
    render(<WhatsAppChat phoneNumber="12-34" defaultOpen />);
    expect((screen.getByRole('button', { name: 'Open in WhatsApp' }) as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByRole('status').textContent).toContain('phone number is invalid');
  });

  it('prefills the message and uses custom labels', () => {
    render(<WhatsAppChat phoneNumber={phoneNumber} defaultOpen defaultMessage="Hi there"
      labels={{ name: 'Nom', subject: 'Sujet', message: 'Texte', close: 'Fermer', fillAll: 'Tout remplir' }} />);
    expect((screen.getByLabelText('Texte') as HTMLTextAreaElement).value).toBe('Hi there');
    expect(screen.getByLabelText('Nom')).toBeTruthy();
    expect(screen.getByLabelText('Sujet')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Fermer' })).toBeTruthy();
    fireEvent.submit(screen.getByLabelText('Nom').closest('form')!);
    expect(screen.getByRole('alert').textContent).toBe('Tout remplir');
  });
});

describe('visibility', () => {
  it('renders nothing when hidden', () => {
    const { container } = render(<WhatsAppChat phoneNumber={phoneNumber} hidden />);
    expect(container.firstChild).toBeNull();
  });

  it('appears after the delay', () => {
    vi.useFakeTimers();
    render(<WhatsAppChat phoneNumber={phoneNumber} showAfter={3000} />);
    expect(screen.queryByRole('button', { name: 'Chat on WhatsApp' })).toBeNull();
    act(() => { vi.advanceTimersByTime(3000); });
    expect(screen.getByRole('button', { name: 'Chat on WhatsApp' })).toBeTruthy();
  });

  it('appears after scrolling far enough', () => {
    Object.defineProperty(document.documentElement, 'scrollHeight', { configurable: true, value: 2000 });
    Object.defineProperty(window, 'innerHeight', { configurable: true, value: 1000 });
    Object.defineProperty(window, 'scrollY', { configurable: true, writable: true, value: 0 });
    render(<WhatsAppChat phoneNumber={phoneNumber} showAfter={{ scrollPercent: 50 }} />);
    expect(screen.queryByRole('button', { name: 'Chat on WhatsApp' })).toBeNull();
    act(() => {
      (window as { scrollY: number }).scrollY = 600;
      window.dispatchEvent(new Event('scroll'));
    });
    expect(screen.getByRole('button', { name: 'Chat on WhatsApp' })).toBeTruthy();
  });

  it('hides on matching paths and follows client-side navigation', () => {
    window.history.pushState({}, '', '/checkout/pay');
    render(<WhatsAppChat phoneNumber={phoneNumber} hideOnPaths={['/checkout/*']} />);
    expect(screen.queryByRole('button', { name: 'Chat on WhatsApp' })).toBeNull();
    act(() => { window.history.pushState({}, '', '/pricing'); });
    expect(screen.getByRole('button', { name: 'Chat on WhatsApp' })).toBeTruthy();
    act(() => { window.history.pushState({}, '', '/checkout/done'); });
    expect(screen.queryByRole('button', { name: 'Chat on WhatsApp' })).toBeNull();
  });
});

describe('matchesPath', () => {
  it('supports exact paths and wildcards', () => {
    expect(matchesPath('/about', ['/about'])).toBe(true);
    expect(matchesPath('/about/team', ['/about'])).toBe(false);
    expect(matchesPath('/blog/2026/post', ['/blog/*'])).toBe(true);
    expect(matchesPath('/a.b', ['/a.b'])).toBe(true);
    expect(matchesPath('/axb', ['/a.b'])).toBe(false);
  });
});

import axe from 'axe-core';
import { renderToString } from 'react-dom/server';

const agents = [
  { id: 'sales', name: 'Ada Obi', role: 'Sales', phoneNumber: '+2348011111111' },
  { id: 'support', name: 'Tunde Bello', role: 'Support', phoneNumber: '+2348022222222' },
];
const mondayHours = (start: string, end: string) => ({
  timezone: 'UTC', schedule: { mon: [start, end] as [string, string] },
});
const monday10am = new Date('2026-03-02T10:00:00Z');

function submitDefaults() {
  fill('Name', 'Ada');
  fill('Subject', 'Order');
  fill('Message', 'Hello');
  fireEvent.submit(screen.getByLabelText('Message').closest('form')!);
}

describe('agents', () => {
  it('shows a picker and routes to the selected agent', () => {
    const open = vi.spyOn(window, 'open').mockReturnValue(null);
    const onSend = vi.fn();
    render(<WhatsAppChat agents={agents} defaultOpen onSend={onSend} />);
    expect(screen.getByRole('group', { name: 'Who would you like to chat with?' })).toBeTruthy();
    expect(screen.getAllByRole('radio')).toHaveLength(2);
    submitDefaults();
    expect(new URL(String(open.mock.calls[0][0])).pathname).toBe('/2348011111111');
    fireEvent.click(screen.getByRole('radio', { name: /Tunde Bello/ }));
    submitDefaults();
    expect(new URL(String(open.mock.calls[1][0])).pathname).toBe('/2348022222222');
    expect(onSend.mock.calls[1][1]).toMatchObject({ id: 'support' });
  });

  it('uses a single agent without a picker, and the top-level number when there are no agents', () => {
    const open = vi.spyOn(window, 'open').mockReturnValue(null);
    const { unmount } = render(<WhatsAppChat agents={[agents[1]]} phoneNumber={phoneNumber} defaultOpen />);
    expect(screen.queryByRole('radio')).toBeNull();
    submitDefaults();
    expect(new URL(String(open.mock.calls[0][0])).pathname).toBe('/2348022222222');
    unmount();
    render(<WhatsAppChat phoneNumber={phoneNumber} defaultOpen />);
    submitDefaults();
    expect(new URL(String(open.mock.calls[1][0])).pathname).toBe('/12025550123');
  });

  it('shows each agent\'s own status and preselects the first agent who is online', () => {
    vi.useFakeTimers({ now: monday10am });
    const open = vi.spyOn(window, 'open').mockReturnValue(null);
    const withHours = [
      { ...agents[0], businessHours: mondayHours('12:00', '18:00') }, // closed at 10:00
      { ...agents[1], businessHours: mondayHours('09:00', '17:00') }, // open
    ];
    render(<WhatsAppChat agents={withHours} defaultOpen />);
    expect(screen.getByRole('radio', { name: /Ada Obi/ }).closest('label')!.textContent).toContain('Offline');
    expect(screen.getByRole('radio', { name: /Tunde Bello/ }).closest('label')!.textContent).toContain('Online');
    expect((screen.getByRole('radio', { name: /Tunde Bello/ }) as HTMLInputElement).checked).toBe(true);
    submitDefaults();
    expect(new URL(String(open.mock.calls[0][0])).pathname).toBe('/2348022222222');
  });
});

describe('business hours', () => {
  it('shows online status and no notice when open', () => {
    vi.useFakeTimers({ now: monday10am });
    render(<WhatsAppChat phoneNumber={phoneNumber} defaultOpen businessHours={mondayHours('09:00', '17:00')} />);
    expect(screen.getByText('Online')).toBeTruthy();
    expect(screen.queryByText(/offline right now/i)).toBeNull();
  });

  it('shows the offline status and message when closed, but still allows sending by default', () => {
    vi.useFakeTimers({ now: monday10am });
    const open = vi.spyOn(window, 'open').mockReturnValue(null);
    render(<WhatsAppChat phoneNumber={phoneNumber} defaultOpen
      businessHours={{ ...mondayHours('12:00', '18:00'), offlineMessage: 'Back at noon' }} />);
    expect(screen.getByText('Offline')).toBeTruthy();
    expect(screen.getByText('Back at noon')).toBeTruthy();
    submitDefaults();
    expect(open).toHaveBeenCalledTimes(1);
  });

  it('blocks sending when allowOfflineMessages is false', () => {
    vi.useFakeTimers({ now: monday10am });
    render(<WhatsAppChat phoneNumber={phoneNumber} defaultOpen
      businessHours={{ ...mondayHours('12:00', '18:00'), allowOfflineMessages: false }} />);
    expect((screen.getByRole('button', { name: 'Open in WhatsApp' }) as HTMLButtonElement).disabled).toBe(true);
  });

  it('updates when time passes', () => {
    vi.useFakeTimers({ now: new Date('2026-03-02T08:59:30Z') });
    render(<WhatsAppChat phoneNumber={phoneNumber} defaultOpen businessHours={mondayHours('09:00', '17:00')} />);
    expect(screen.getByText('Offline')).toBeTruthy();
    act(() => { vi.advanceTimersByTime(60_000); });
    expect(screen.getByText('Online')).toBeTruthy();
  });

  it('renders no status on the server, so hydration matches', () => {
    const html = renderToString(<WhatsAppChat phoneNumber={phoneNumber} defaultOpen businessHours={mondayHours('09:00', '17:00')} />);
    expect(html).not.toContain('wcr-status');
    expect(html).not.toContain('wcr-offline');
  });
});

describe('page context', () => {
  it('appends the footer with title, url and utm, never the query token', () => {
    const open = vi.spyOn(window, 'open').mockReturnValue(null);
    window.history.pushState({}, '', '/pricing?utm_source=ads&utm_campaign=spring&token=secret#x');
    document.title = 'Pricing';
    render(<WhatsAppChat phoneNumber={phoneNumber} defaultOpen includePageContext />);
    fill('Name', 'Ada');
    fill('Subject', 'Hi');
    fill('Message', 'Hello');
    fireEvent.submit(screen.getByLabelText('Message').closest('form')!);
    const text = new URL(String(open.mock.calls[0][0])).searchParams.get('text')!;
    expect(text).toContain('---\nPage: Pricing\nURL: http://localhost:3000/pricing\nSource: ads / spring');
    expect(text).not.toContain('secret');
  });

  it('passes page to a custom template and onSend, and is off by default', () => {
    const open = vi.spyOn(window, 'open').mockReturnValue(null);
    const onSend = vi.fn();
    const template = vi.fn((d: { message: string }) => d.message);
    const { unmount } = render(<WhatsAppChat phoneNumber={phoneNumber} defaultOpen includePageContext
      messageTemplate={template} onSend={onSend} />);
    submitDefaults();
    expect(template.mock.calls[0][0]).toHaveProperty('page');
    expect(onSend.mock.calls[0][0].page.text).toContain('URL:');
    unmount();
    render(<WhatsAppChat phoneNumber={phoneNumber} defaultOpen />);
    submitDefaults();
    expect(new URL(String(open.mock.calls[1][0])).searchParams.get('text')).not.toContain('URL:');
  });
});

describe('controlled state, notification dot and direction', () => {
  it('follows isOpen and reports changes through onOpenChange', () => {
    const onOpenChange = vi.fn();
    const { rerender } = render(<WhatsAppChat phoneNumber={phoneNumber} isOpen={false} onOpenChange={onOpenChange} />);
    const launcher = screen.getByRole('button', { name: 'Chat on WhatsApp' });
    fireEvent.click(launcher);
    expect(onOpenChange).toHaveBeenLastCalledWith(true);
    expect(launcher.getAttribute('aria-expanded')).toBe('false'); // parent has not changed the prop yet
    rerender(<WhatsAppChat phoneNumber={phoneNumber} isOpen onOpenChange={onOpenChange} />);
    expect(launcher.getAttribute('aria-expanded')).toBe('true');
    fireEvent.click(screen.getByRole('button', { name: 'Close WhatsApp form' }));
    expect(onOpenChange).toHaveBeenLastCalledWith(false);
  });

  it('shows the notification dot until first opened', () => {
    render(<WhatsAppChat phoneNumber={phoneNumber} showNotificationDot />);
    const launcher = screen.getByRole('button', { name: 'Chat on WhatsApp' });
    expect(launcher.querySelector('.wcr-dot')).not.toBeNull();
    fireEvent.click(launcher);
    expect(launcher.querySelector('.wcr-dot')).toBeNull();
    fireEvent.click(launcher);
    expect(launcher.querySelector('.wcr-dot')).toBeNull();
  });

  it('sets direction and theme attributes', () => {
    const { container, rerender } = render(<WhatsAppChat phoneNumber={phoneNumber} dir="rtl" theme="auto" position="bottom-end" />);
    const root = container.firstElementChild!;
    expect(root.getAttribute('dir')).toBe('rtl');
    expect(root.getAttribute('data-theme')).toBe('auto');
    expect(root.getAttribute('data-position')).toBe('bottom-end');
    rerender(<WhatsAppChat phoneNumber={phoneNumber} />);
    expect(container.firstElementChild!.hasAttribute('dir')).toBe(false);
  });
});

describe('keyboard and focus', () => {
  it('moves focus to the first field on open, closes on Escape and returns focus to the launcher', () => {
    render(<WhatsAppChat phoneNumber={phoneNumber} />);
    const launcher = screen.getByRole('button', { name: 'Chat on WhatsApp' });
    fireEvent.click(launcher);
    expect(document.activeElement).toBe(screen.getByLabelText('Name'));
    fireEvent.keyDown(document.activeElement!, { key: 'Escape' });
    expect(launcher.getAttribute('aria-expanded')).toBe('false');
    expect(document.activeElement).toBe(launcher);
  });
});

describe('accessibility (axe)', () => {
  async function violations(node: Element) {
    const results = await axe.run(node, { rules: { 'color-contrast': { enabled: false } } });
    return results.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.html).join(' | ')}`);
  }

  it('has no violations for the closed launcher', async () => {
    const { container } = render(<WhatsAppChat phoneNumber={phoneNumber} />);
    expect(await violations(container)).toEqual([]);
  });

  it('has no violations for the open form with agents, hours and an offline notice', async () => {
    vi.useRealTimers();
    const { container } = render(<WhatsAppChat agents={agents} defaultOpen includePageContext
      businessHours={mondayHours('00:00', '00:01')} />);
    expect(await violations(container)).toEqual([]);
  });

  it('has no violations in the icon variant with a greeting', async () => {
    const { container } = render(<WhatsAppChat phoneNumber={phoneNumber} variant="icon" greeting="Hi" showNotificationDot />);
    expect(await violations(container)).toEqual([]);
  });
});
