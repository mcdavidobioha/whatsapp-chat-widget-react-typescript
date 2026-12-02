import type { FormattedSubmission, MessageDetails, WhatsAppAgent } from './types.js';

/** Turn the form details into the payload sent to transports, webhooks and `onBeforeHandoff`. */
export function buildSubmission(details: MessageDetails, agent?: WhatsAppAgent): FormattedSubmission {
  const page = details.page;
  const submission: FormattedSubmission = {
    name: details.name,
    subject: details.subject,
    message: details.message,
    utm: page ? page.utm : {},
    timestamp: Date.now(),
  };
  if (agent) submission.selectedAgent = agent.role ? { id: agent.id, name: agent.name, role: agent.role } : { id: agent.id, name: agent.name };
  if (page && (page.title || page.url || page.referrer)) {
    submission.pageContext = {};
    if (page.title) submission.pageContext.title = page.title;
    if (page.url) submission.pageContext.url = page.url;
    if (page.referrer) submission.pageContext.referrer = page.referrer;
  }
  return submission;
}

/**
 * Send a lead to a webhook without waiting for it. Uses `navigator.sendBeacon`, which the browser finishes even while
 * the page navigates to WhatsApp, and falls back to `fetch` with `keepalive`. Every failure is swallowed.
 */
export function sendLead(url: string, payload: unknown): void {
  try {
    const body = JSON.stringify(payload);
    if (typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function'
      && navigator.sendBeacon(url, new Blob([body], { type: 'application/json' }))) return;
    if (typeof fetch === 'function') {
      fetch(url, { method: 'POST', body, headers: { 'Content-Type': 'application/json' }, keepalive: true, credentials: 'omit' })
        .catch(() => undefined);
    }
  } catch (error) {
    // A webhook problem must never stop the visitor reaching WhatsApp.
  }
}

/** Run `onBeforeHandoff`, waiting at most `timeoutMs` for an async callback and ignoring its errors. */
export async function runBeforeHandoff(
  callback: (payload: FormattedSubmission) => void | Promise<void>,
  payload: FormattedSubmission,
  timeoutMs = 1500,
): Promise<void> {
  try {
    const result = callback(payload);
    if (result && typeof (result as Promise<void>).then === 'function') {
      let timer: ReturnType<typeof setTimeout> | undefined;
      const timeout = new Promise<void>((resolve) => { timer = setTimeout(resolve, timeoutMs); });
      await Promise.race([(result as Promise<void>).catch(() => undefined), timeout]);
      clearTimeout(timer);
    }
  } catch (error) {
    // Ignored for the same reason.
  }
}

/**
 * Open WhatsApp in a new tab. Returns false when the browser has no click activation left (for example after a slow
 * async step), in which case the caller should show a button the visitor can click instead of a blocked popup.
 */
export function openWhatsApp(url: string): boolean {
  const activation = (navigator as Navigator & { userActivation?: { isActive: boolean } }).userActivation;
  if (activation && !activation.isActive) return false;
  window.open(url, '_blank', 'noopener,noreferrer');
  return true;
}
