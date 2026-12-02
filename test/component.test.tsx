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
