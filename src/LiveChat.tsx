import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import type { LiveSession, ThreadMessage } from './core/session.js';
import type { WhatsAppChatLabels } from './core/types.js';

interface LiveChatProps {
  session: LiveSession;
  labels: WhatsAppChatLabels;
  canHandoff: boolean;
  onSend(text: string): void;
  onRetry(message: ThreadMessage): void;
  onHandoff(): void;
  onEnd(): void;
}

function statusText(message: ThreadMessage, labels: WhatsAppChatLabels) {
  if (message.status === 'sending') return labels.sending;
  if (message.status === 'delivered') return labels.delivered;
  if (message.status === 'failed') return labels.sendFailed;
  return labels.sent;
}

/** The conversation thread and composer shown in the panel when a live transport is in use. */
export function LiveChat({ session, labels, canHandoff, onSend, onRetry, onHandoff, onEnd }: LiveChatProps) {
  const [text, setText] = useState('');
  const field = useRef<HTMLTextAreaElement>(null);
  const log = useRef<HTMLDivElement>(null);

  useEffect(() => { field.current?.focus(); }, []);
  useEffect(() => {
    const node = log.current;
    if (node) node.scrollTop = node.scrollHeight;
  }, [session.thread.length]);

  function send() {
    const value = text.trim();
    if (!value) return;
    setText('');
    onSend(value);
  }

  function onKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      send();
    }
  }

  return (
    <div className="wcr-live">
      <div className="wcr-live-bar">
        {canHandoff && <button type="button" className="wcr-link" onClick={onHandoff}>{labels.continueOnWhatsApp}</button>}
        <button type="button" className="wcr-link" onClick={onEnd}>{labels.endChat}</button>
      </div>
      <div className="wcr-thread" role="log" aria-live="polite" aria-label={labels.conversation} ref={log} tabIndex={0}>
        {session.thread.map((message) => (
          <div key={message.id} className="wcr-msg" data-sender={message.sender} data-status={message.status}>
            <p className="wcr-msg-text">{message.text}</p>
            {message.sender === 'visitor' && message.status && (
              <span className="wcr-msg-meta">
                {statusText(message, labels)}
                {message.status === 'failed' && (
                  <> · <button type="button" className="wcr-link" onClick={() => onRetry(message)}>{labels.retry}</button></>
                )}
              </span>
            )}
          </div>
        ))}
      </div>
      <form className="wcr-composer" onSubmit={(event) => { event.preventDefault(); send(); }}>
        <label className="wcr-sr-only" htmlFor={`${session.id}-composer`}>{labels.composer}</label>
        <textarea id={`${session.id}-composer`} ref={field} rows={2} maxLength={1000} value={text}
          onChange={(event) => setText(event.target.value)} onKeyDown={onKeyDown} />
        <button className="wcr-primary" type="submit" disabled={!text.trim()}>{labels.send}</button>
      </form>
    </div>
  );
}
