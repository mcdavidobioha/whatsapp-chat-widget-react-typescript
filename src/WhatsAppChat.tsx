'use client';

import { useEffect, useId, useInsertionEffect, useRef, useState, type FormEvent } from 'react';
import { createWhatsAppUrl, normalizePhoneNumber } from './message.js';
import { widgetCss } from './styles.generated.js';

const STYLE_ID = 'wcr-widget-styles';

function injectStyles() {
  if (typeof document === 'undefined' || document.getElementById(STYLE_ID)) return;
  const style = document.createElement('style');
  style.id = STYLE_ID;
  style.textContent = widgetCss;
  document.head.appendChild(style);
}

export interface WhatsAppChatProps {
  /** International number with country code, with an optional leading +. */
  phoneNumber: string;
  title?: string;
  buttonLabel?: string;
  position?: 'bottom-right' | 'bottom-left';
  /** Show only the WhatsApp icon on the launcher; the label stays available to screen readers. */
  iconOnly?: boolean;
  /** Inject the widget styles automatically. Set to false if you import `whatsapp-chat-widget-react/styles.css` yourself. */
  injectStyles?: boolean;
}

export function WhatsAppChat({
  phoneNumber,
  title = 'Contact us',
  buttonLabel = 'Chat on WhatsApp',
  position = 'bottom-right',
  iconOnly = false,
  injectStyles: shouldInjectStyles = true,
}: WhatsAppChatProps) {
  const [open, setOpen] = useState(false);
  const [formError, setFormError] = useState('');
  const launcher = useRef<HTMLButtonElement>(null);
  const nameInput = useRef<HTMLInputElement>(null);
  const id = useId();
  const validNumber = normalizePhoneNumber(phoneNumber) !== null;

  useInsertionEffect(() => {
    if (shouldInjectStyles) injectStyles();
  }, [shouldInjectStyles]);

  useEffect(() => {
    if (open) {
      nameInput.current?.focus();
    }
  }, [open]);

  function close() {
    setOpen(false);
    launcher.current?.focus();
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const name = String(data.get('name') ?? '').trim();
    const subject = String(data.get('subject') ?? '').trim();
    const message = String(data.get('message') ?? '').trim();

    if (!name || !subject || !message) {
      setFormError('Enter a name, subject, and message.');
      return;
    }
    if (!validNumber) return;

    setFormError('');
    window.open(createWhatsAppUrl(phoneNumber, { name, subject, message }), '_blank', 'noopener,noreferrer');
  }

  return (
    <div className="wcr-widget" data-position={position}
      onKeyDown={(event) => {
        if (open && event.key === 'Escape') {
          event.stopPropagation();
          close();
        }
      }}>
      <section className="wcr-panel" id={`${id}-panel`} aria-labelledby={`${id}-title`} hidden={!open}>
        <div className="wcr-heading">
          <h2 id={`${id}-title`}>{title}</h2>
          <button type="button" className="wcr-close" aria-label="Close WhatsApp form" onClick={close}>×</button>
        </div>
        <p className="wcr-hint" id={`${id}-hint`}>Prepare a draft here, then review and send it in WhatsApp.</p>
        <form className="wcr-form" aria-describedby={`${id}-hint`} onSubmit={submit}>
          <label htmlFor={`${id}-name`}>Name
            <input id={`${id}-name`} name="name" autoComplete="name" ref={nameInput} maxLength={120} required />
          </label>
          <label htmlFor={`${id}-subject`}>Subject
            <input id={`${id}-subject`} name="subject" maxLength={180} required />
          </label>
          <label htmlFor={`${id}-message`}>Message
            <textarea id={`${id}-message`} name="message" rows={3} maxLength={1000} required />
          </label>
          {!validNumber && <p className="wcr-error" role="status">WhatsApp contact is unavailable: the phone number is invalid.</p>}
          {formError && <p className="wcr-error" role="alert">{formError}</p>}
          <button className="wcr-primary" type="submit" disabled={!validNumber}>Open in WhatsApp</button>
        </form>
      </section>
      <button className="wcr-primary wcr-launcher" data-icon-only={iconOnly || undefined} type="button" ref={launcher}
        aria-expanded={open} aria-controls={`${id}-panel`}
        onClick={() => open ? close() : setOpen(true)}>
        <svg className="wcr-icon" viewBox="0 0 24 24" width="24" height="24" fill="currentColor" aria-hidden="true" focusable="false">
          <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z" />
        </svg>
        {iconOnly ? <span className="wcr-sr-only">{buttonLabel}</span> : buttonLabel}
      </button>
    </div>
  );
}
