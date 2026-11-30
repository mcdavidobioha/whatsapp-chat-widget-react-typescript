'use client';

import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { createWhatsAppUrl, normalizePhoneNumber } from './message.js';

export interface WhatsAppChatProps {
  /** International number with country code, with an optional leading +. */
  phoneNumber: string;
  title?: string;
  buttonLabel?: string;
  position?: 'bottom-right' | 'bottom-left';
}

export function WhatsAppChat({
  phoneNumber,
  title = 'Contact us',
  buttonLabel = 'Chat on WhatsApp',
  position = 'bottom-right',
}: WhatsAppChatProps) {
  const [open, setOpen] = useState(false);
  const [formError, setFormError] = useState('');
  const launcher = useRef<HTMLButtonElement>(null);
  const nameInput = useRef<HTMLInputElement>(null);
  const id = useId();
  const validNumber = normalizePhoneNumber(phoneNumber) !== null;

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
      <button className="wcr-primary wcr-launcher" type="button" ref={launcher}
        aria-expanded={open} aria-controls={`${id}-panel`}
        onClick={() => open ? close() : setOpen(true)}>
        <svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
          <path d="M20.5 11.5a8.5 8.5 0 0 1-12.7 7.4L3 20.5l1.6-4.9a8.5 8.5 0 1 1 15.9-4.1Z" />
          <path strokeLinecap="round" d="M8 11.5h8" />
        </svg>
        {buttonLabel}
      </button>
    </div>
  );
}
