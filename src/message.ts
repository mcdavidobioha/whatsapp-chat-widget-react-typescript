import type { PageContext } from './pageContext.js';

export interface MessageDetails {
  name: string;
  subject: string;
  message: string;
  /** Present when `includePageContext` is enabled. */
  page?: PageContext;
}

export function normalizePhoneNumber(value: string) {
  const number = value.trim().replace(/^\+/, '');
  return /^[1-9]\d{6,14}$/.test(number) ? number : null;
}

export function defaultMessageTemplate(details: MessageDetails) {
  const header = [
    details.name && `Name: ${details.name}`,
    details.subject && `Subject: ${details.subject}`,
  ].filter(Boolean).join('\n');
  const body = header ? `${header}\n\n${details.message}` : details.message;
  return details.page?.text ? `${body}\n\n${details.page.text}` : body;
}

export function createWhatsAppUrl(
  phoneNumber: string,
  details: MessageDetails,
  template: (details: MessageDetails) => string = defaultMessageTemplate,
) {
  const number = normalizePhoneNumber(phoneNumber);
  if (!number) throw new TypeError('Expected an international phone number.');
  return `https://wa.me/${number}?text=${encodeURIComponent(template(details))}`;
}
