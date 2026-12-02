'use client';

import {
  useContext, useEffect, useId, useInsertionEffect, useRef, useState,
  type CSSProperties, type FormEvent, type ReactNode,
} from 'react';
import { WidgetBridgeContext } from './context.js';
import { LiveChat } from './LiveChat.js';
import { useClock, usePathname, useRevealed, matchesPath, type ShowAfter } from './hooks.js';
import { WHATSAPP_ICON_PATH } from './core/icon.js';
import { widgetCss } from './core/styles.js';
import { buildSubmission, openWhatsApp, runBeforeHandoff, sendLead } from './core/lead.js';
import { formatTranscript, loadSession, randomId, saveSession, type LiveSession, type ThreadMessage } from './core/session.js';
import type {
  BusinessHoursConfig, FormattedSubmission, MessageDetails, PageContext, PageContextOptions, WhatsAppAIConfig,
  WhatsAppAgent, WhatsAppChatLabels, WhatsAppTransportAdapter, WidgetDraft,
} from './core/types.js';
import { buildPageContext, createWhatsAppUrl, defaultLabels, isOpenNow, normalizePhoneNumber } from './core/utils.js';

const STYLE_ID = 'wcr-widget-styles';

function injectStyles() {
  if (typeof document === 'undefined' || document.getElementById(STYLE_ID)) return;
  const style = document.createElement('style');
  style.id = STYLE_ID;
  style.textContent = widgetCss;
  document.head.appendChild(style);
}

export interface WhatsAppChatProps {
  /**
   * WhatsApp number in international format: 7–15 digits, optional leading `+`, no spaces or dashes.
   * Required unless `agents` is set; used when no agent is selected.
   * @example "+12025550123"
   */
  phoneNumber?: string;
  /**
   * People or departments to choose from. With two or more, a picker is shown and the chat opens with the
   * selected agent's number. With one, that agent's number is used and no picker is shown.
   */
  agents?: WhatsAppAgent[];
  /** Opening hours. Shows an online/offline indicator and an offline notice outside hours. */
  businessHours?: BusinessHoursConfig;
  /**
   * Append the page title, URL (without query or hash), UTM source and optionally referrer to the message.
   * `true` includes the title, URL and UTM parameters. @default false
   */
  includePageContext?: boolean | PageContextOptions;
  /** Heading inside the form. @default "Contact us" */
  title?: string;
  /** Text on the launcher, and its accessible name in the icon variant. @default "Chat on WhatsApp" */
  buttonLabel?: string;
  /**
   * Where the widget sits. `bottom-right` and `bottom-left` are physical; `bottom-end` and `bottom-start`
   * follow the reading direction (right in LTR, left in RTL for `bottom-end`). @default "bottom-right"
   */
  position?: 'bottom-right' | 'bottom-left' | 'bottom-end' | 'bottom-start';
  /** Text direction. `auto` follows the page. @default "auto" */
  dir?: 'ltr' | 'rtl' | 'auto';
  /** `pill` shows the icon and label; `icon` shows only the round WhatsApp icon. @default "pill" */
  variant?: 'pill' | 'icon';
  /** @deprecated Use `variant="icon"`. */
  iconOnly?: boolean;
  /** Launcher size. @default "md" */
  size?: 'sm' | 'md' | 'lg';
  /**
   * `green` (dark green), `brand` (bright WhatsApp green), `light`, `dark`, or `auto`
   * (green launcher; the panel follows the visitor's light/dark preference). @default "green"
   */
  theme?: 'green' | 'brand' | 'dark' | 'light' | 'auto';
  /** Any CSS color. Overrides the theme's accent. @example "#6d28d9" */
  accentColor?: string;
  /** Distance from the screen edges in pixels. @default {"x":16,"y":16} */
  offset?: { x?: number; y?: number };
  /** CSS z-index of the widget. Can also be set with `--wa-z-index`. @default 1000 */
  zIndex?: number;
  /** Extra class name on the root element. */
  className?: string;
  /** Inline styles on the root element. */
  style?: CSSProperties;
  /** A short bubble above the closed launcher. @example "Chat with us 👋" */
  greeting?: string;
  /** Show a small notification dot on the launcher until the widget is first opened. @default false */
  showNotificationDot?: boolean;
  /** Replaces the helper text under the title. @default "Prepare a draft here, then review and send it in WhatsApp." */
  hint?: string;
  /** Text on the form's submit button. @default "Open in WhatsApp" */
  submitLabel?: string;
  /** Pre-fills the message field. @default "" */
  defaultMessage?: string;
  /** Set `name` or `subject` to false to hide that field. @default {"name":true,"subject":true} */
  fields?: { name?: boolean; subject?: boolean };
  /** Builds the text sent to WhatsApp from the form details. Defaults to "Name:", "Subject:", the message, then the page context. */
  messageTemplate?: (details: MessageDetails) => string;
  /** Control the open state from outside. Pair with `onOpenChange`. */
  isOpen?: boolean;
  /** Start with the form open (uncontrolled). @default false */
  defaultOpen?: boolean;
  /** Called whenever the visitor opens or closes the form. */
  onOpenChange?: (open: boolean) => void;
  /** Override built-in text, for translations. See `WhatsAppChatLabels` for every key. */
  labels?: Partial<WhatsAppChatLabels>;
  /** Delay the launcher by milliseconds, or `{ ms, scrollPercent }` to also wait for scrolling. @default 0 */
  showAfter?: number | ShowAfter;
  /** Render nothing. @default false */
  hidden?: boolean;
  /** Hide on these pathnames; `*` matches any characters. Follows client-side navigation. @example ["/checkout/*"] */
  hideOnPaths?: string[];
  /** Called when the form opens. */
  onOpen?: () => void;
  /** Called when the form closes. */
  onClose?: () => void;
  /** Called with the form details (and the chosen agent's id) when the visitor opens WhatsApp. */
  onSend?: (details: MessageDetails, agent?: WhatsAppAgent) => void;
  /**
   * How a conversation is delivered. `"handoff"` (default) opens WhatsApp with the draft; no backend needed.
   * Pass an adapter with `mode: "live"` (see `createWebhookTransport`) to chat inside the widget instead.
   * Create the adapter once, outside your component. @default "handoff"
   */
  transport?: 'handoff' | WhatsAppTransportAdapter;
  /**
   * Bring-your-own-AI hooks: `polishMessage` adds a "Polish with AI" button, and `routeAndTriage` can route to an agent,
   * answer instantly, or refine the message before it is sent. The widget never calls an LLM or holds a key.
   */
  ai?: WhatsAppAIConfig;
  /** POST every submission to this URL as JSON, without blocking the handoff (beacon, falling back to keepalive fetch). Failures are ignored. @example "https://hooks.example.com/leads" */
  webhookUrl?: string;
  /** Called with the submission before WhatsApp opens. An async callback is awaited for up to 1.5 seconds; errors are ignored. */
  onBeforeHandoff?: (payload: FormattedSubmission) => void | Promise<void>;
  /** Called when the visitor answers an AI instant reply: `resolved` is true for "That solved it". */
  onDeflection?: (event: { reply: string; resolved: boolean; submission: FormattedSubmission }) => void;
  /** Stable ID for this widget. Keys the live chat in `sessionStorage` so a reload keeps the conversation. @default "default" */
  widgetId?: string;
  /** Inject the widget CSS automatically. Set to false to import `whatsapp-chat-widget-react/styles.css` yourself. @default true */
  injectStyles?: boolean;
}

/** The "Polish with AI" button appears once the visitor has typed this much. */
const MIN_POLISH_LENGTH = 10;

type View =
  | { kind: 'form' }
  | { kind: 'instant'; reply: string; details: MessageDetails; agent?: WhatsAppAgent }
  | { kind: 'ready'; url: string }
  | { kind: 'resolved' }
  | { kind: 'live' };

function initials(name: string) {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]?.toUpperCase()).join('');
}

function Status({ online, labels }: { online: boolean | undefined; labels: WhatsAppChatLabels }) {
  if (online === undefined) return null;
  return (
    <span className="wcr-status" data-online={online}>
      <span className="wcr-status-dot" aria-hidden="true" />
      {online ? labels.online : labels.offline}
    </span>
  );
}

/**
 * A floating WhatsApp contact widget: a launcher button that opens a name/subject/message form
 * and hands the draft to WhatsApp (wa.me). No backend or API key. Client component.
 *
 * @example
 * <WhatsAppChat phoneNumber="+12025550123" variant="icon" theme="brand" />
 */
export function WhatsAppChat({
  phoneNumber,
  agents,
  businessHours,
  includePageContext = false,
  title = 'Contact us',
  buttonLabel = 'Chat on WhatsApp',
  position = 'bottom-right',
  dir = 'auto',
  variant,
  iconOnly = false,
  size = 'md',
  theme = 'green',
  accentColor,
  offset,
  zIndex,
  className,
  style,
  greeting,
  showNotificationDot = false,
  hint = 'Prepare a draft here, then review and send it in WhatsApp.',
  submitLabel = 'Open in WhatsApp',
  defaultMessage = '',
  fields,
  messageTemplate,
  isOpen,
  defaultOpen = false,
  onOpenChange,
  labels,
  showAfter,
  hidden = false,
  hideOnPaths,
  onOpen,
  onClose,
  onSend,
  transport = 'handoff',
  ai,
  webhookUrl,
  onBeforeHandoff,
  onDeflection,
  widgetId = 'default',
  injectStyles: shouldInjectStyles = true,
}: WhatsAppChatProps) {
  const controlled = isOpen !== undefined;
  const [innerOpen, setInnerOpen] = useState(defaultOpen);
  const open = controlled ? isOpen : innerOpen;
  const [formError, setFormError] = useState('');
  const [chosenId, setChosenId] = useState<string>();
  const [seen, setSeen] = useState(defaultOpen);
  const [view, setView] = useState<View>({ kind: 'form' });
  const [busy, setBusy] = useState(false);
  const [routedId, setRoutedId] = useState<string>();
  const [polish, setPolish] = useState<{ busy: boolean; original?: string; error?: boolean }>({ busy: false });
  const [messageLength, setMessageLength] = useState(defaultMessage.length);
  const [session, setSession] = useState<LiveSession | null>(null);
  const [draft, setDraft] = useState<WidgetDraft>();
  const launcher = useRef<HTMLButtonElement>(null);
  const nameRef = useRef<HTMLInputElement>(null);
  const subjectRef = useRef<HTMLInputElement>(null);
  const messageRef = useRef<HTMLTextAreaElement>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const bridge = useContext(WidgetBridgeContext);
  const id = useId();
  const live = typeof transport === 'object' && transport.mode === 'live';
  const transportRef = useRef(transport);
  transportRef.current = transport;
  const showName = fields?.name !== false;
  const showSubject = fields?.subject !== false;
  const shape = variant ?? (iconOnly ? 'icon' : 'pill');
  const text = { ...defaultLabels, ...labels };
  const revealed = useRevealed(showAfter);
  const pathname = usePathname(Boolean(hideOnPaths?.length));
  const pathHidden = Boolean(hideOnPaths?.length) && (pathname === '' || matchesPath(pathname, hideOnPaths ?? []));

  const agentList = agents ?? [];
  const hasHours = Boolean(businessHours) || agentList.some((agent) => agent.businessHours);
  const now = useClock(hasHours);
  const statusOf = (hours: BusinessHoursConfig | undefined): boolean | undefined =>
    hours && now ? isOpenNow(hours, now) : undefined;
  const hoursFor = (agent?: WhatsAppAgent) => agent?.businessHours ?? businessHours;

  const firstOpenAgent = agentList.find((agent) => statusOf(hoursFor(agent)) !== false);
  const selected = agentList.find((agent) => agent.id === chosenId) ?? firstOpenAgent ?? agentList[0];
  const targetNumber = selected?.phoneNumber ?? phoneNumber ?? '';
  const validNumber = normalizePhoneNumber(targetNumber) !== null;
  const needsNumber = !live;
  const selectedOnline = statusOf(hoursFor(selected));
  const closed = selectedOnline === false;
  const offlineHours = hoursFor(selected);
  const sendBlocked = closed && offlineHours?.allowOfflineMessages === false;

  useInsertionEffect(() => {
    if (shouldInjectStyles) injectStyles();
  }, [shouldInjectStyles]);

  // Restore a live conversation after a reload.
  useEffect(() => {
    if (!live) return;
    const saved = loadSession(widgetId);
    if (saved) {
      setSession(saved);
      setView({ kind: 'live' });
    }
  }, [live, widgetId]);

  useEffect(() => {
    if (live && session) saveSession(widgetId, session);
  }, [live, session, widgetId]);

  // Receive replies for as long as a conversation is active.
  const sessionId = session?.id;
  useEffect(() => {
    const adapter = transportRef.current;
    if (!sessionId || typeof adapter !== 'object' || !adapter.subscribe) return undefined;
    return adapter.subscribe((incoming) => {
      setSession((current) => (current && !current.thread.some((m) => m.id === incoming.id)
        ? { ...current, thread: [...current.thread, { id: incoming.id, text: incoming.text, sender: incoming.sender, timestamp: incoming.timestamp }] }
        : current));
    }, { sessionId });
  }, [sessionId]);

  useEffect(() => {
    if (open && view.kind === 'form') {
      setSeen(true);
      (nameRef.current ?? subjectRef.current ?? messageRef.current)?.focus();
    }
    if (open) setSeen(true);
  }, [open, view.kind]);

  // Apply a draft once the form is on screen: fill the fields, then focus the first empty one.
  useEffect(() => {
    if (!draft || !open || view.kind !== 'form' || !revealed) return;
    const fieldsInOrder = [
      [nameRef.current, draft.name],
      [subjectRef.current, draft.subject],
      [messageRef.current, draft.message],
    ] as const;
    if (!fieldsInOrder.some(([node]) => node) ) return;
    for (const [node, value] of fieldsInOrder) if (node && value !== undefined) node.value = value;
    if (messageRef.current) setMessageLength(messageRef.current.value.trim().length);
    if (draft.agentId && agentList.some((agent) => agent.id === draft.agentId)) setChosenId(draft.agentId);
    (fieldsInOrder.map(([node]) => node).find((node) => node && !node.value) ?? messageRef.current)?.focus();
    setDraft(undefined);
  }, [draft, open, view.kind, revealed]); // eslint-disable-line react-hooks/exhaustive-deps

  function setOpen(next: boolean) {
    if (!controlled) setInnerOpen(next);
    onOpenChange?.(next);
    if (next) onOpen?.();
    else onClose?.();
  }

  function close() {
    setOpen(false);
    launcher.current?.focus();
  }

  // The provider (if any) can open, close and pre-fill the widget from outside.
  const handleRef = useRef<{ open(): void; close(): void; openWithDraft(d: WidgetDraft): void }>(undefined);
  handleRef.current = {
    open: () => { if (!open) setOpen(true); },
    close: () => { if (open) setOpen(false); },
    openWithDraft: (next) => {
      // During a live chat the form is not on screen, so there is nothing to fill: just open the conversation.
      if (view.kind !== 'live') {
        setView({ kind: 'form' });
        setDraft(next);
      }
      if (!open) setOpen(true);
    },
  };
  useEffect(() => {
    if (!bridge) return undefined;
    const unregister = bridge.register({
      open: () => handleRef.current?.open(),
      close: () => handleRef.current?.close(),
      openWithDraft: (next) => handleRef.current?.openWithDraft(next),
    });
    return () => { unregister(); bridge.report(false); };
  }, [bridge]);
  useEffect(() => { bridge?.report(open); }, [bridge, open]);

  function pageContextForAI(): PageContext {
    return buildPageContext(includePageContext || true) ?? { utm: {}, text: '' };
  }

  async function polishDraft() {
    const field = messageRef.current;
    if (!field || !ai?.polishMessage || polish.busy || field.value.trim().length < MIN_POLISH_LENGTH) return;
    const original = field.value;
    setPolish({ busy: true });
    try {
      const result = await ai.polishMessage(original, pageContextForAI());
      if (typeof result === 'string' && result.trim()) {
        field.value = result.trim().slice(0, 1000);
        setMessageLength(field.value.length);
        setPolish({ busy: false, original });
      } else setPolish({ busy: false });
    } catch (error) {
      setPolish({ busy: false, error: true });
    }
  }

  function undoPolish() {
    if (messageRef.current && polish.original !== undefined) {
      messageRef.current.value = polish.original;
      setMessageLength(polish.original.length);
    }
    setPolish({ busy: false });
    messageRef.current?.focus();
  }

  /** Everything that happens once the visitor has committed to sending: webhook, callback, then WhatsApp or live chat. */
  async function deliver(details: MessageDetails, agent?: WhatsAppAgent) {
    const submission = buildSubmission(details, agent);
    if (agent) onSend?.(details, agent);
    else onSend?.(details);
    if (webhookUrl) sendLead(webhookUrl, submission);
    if (onBeforeHandoff) await runBeforeHandoff(onBeforeHandoff, submission);

    if (live) {
      const started: LiveSession = { id: randomId(), name: details.name, subject: details.subject, agentId: agent?.id, thread: [] };
      setSession(started);
      setView({ kind: 'live' });
      post(started.id, details.message, submission);
      return;
    }
    const url = createWhatsAppUrl(agent?.phoneNumber ?? phoneNumber ?? '', details, messageTemplate);
    if (!openWhatsApp(url)) setView({ kind: 'ready', url });
  }

  /** Add a visitor message to the thread and send it through the transport. */
  function post(sessionKey: string, message: string, base: FormattedSubmission, existing?: ThreadMessage) {
    const adapter = transportRef.current;
    if (typeof adapter !== 'object') return;
    const local: ThreadMessage = existing
      ? { ...existing, status: 'sending' }
      : { id: randomId(), text: message, sender: 'visitor', timestamp: Date.now(), status: 'sending' };
    setSession((current) => {
      const base_ = current ?? { id: sessionKey, name: base.name, subject: base.subject, thread: [] };
      const thread = existing ? base_.thread.map((m) => (m.id === local.id ? local : m)) : [...base_.thread, local];
      return { ...base_, thread };
    });
    const update = (status: ThreadMessage['status']) =>
      setSession((current) => (current ? { ...current, thread: current.thread.map((m) => (m.id === local.id ? { ...m, status } : m)) } : current));
    adapter.sendMessage({ ...base, message, sessionId: sessionKey, timestamp: Date.now() })
      .then((result) => update(result.status))
      .catch(() => update('failed'));
  }

  function sendInThread(message: string) {
    if (!session) return;
    const agent = agentList.find((a) => a.id === session.agentId);
    post(session.id, message, buildSubmission({ name: session.name, subject: session.subject, message }, agent));
  }

  function retry(message: ThreadMessage) {
    if (!session) return;
    const agent = agentList.find((a) => a.id === session.agentId);
    post(session.id, message.text, buildSubmission({ name: session.name, subject: session.subject, message: message.text }, agent), message);
  }

  function handoffTranscript() {
    if (!session) return;
    const agent = agentList.find((a) => a.id === session.agentId) ?? selected;
    const number = agent?.phoneNumber ?? phoneNumber ?? '';
    const body = formatTranscript(session.thread, { visitor: text.you, agent: text.agent });
    const url = createWhatsAppUrl(number, { name: session.name, subject: session.subject, message: body || session.subject }, messageTemplate);
    window.open(url, '_blank', 'noopener,noreferrer');
  }

  function endChat() {
    saveSession(widgetId, null);
    formRef.current?.reset(); // start the next conversation with an empty form
    setMessageLength(defaultMessage.length);
    setPolish({ busy: false });
    setSession(null);
    setView({ kind: 'form' });
    setRoutedId(undefined);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const details: MessageDetails = {
      name: showName ? String(data.get('name') ?? '').trim() : '',
      subject: showSubject ? String(data.get('subject') ?? '').trim() : '',
      message: String(data.get('message') ?? '').trim(),
    };

    if ((showName && !details.name) || (showSubject && !details.subject) || !details.message) {
      setFormError(text.fillAll);
      return;
    }
    if ((needsNumber && !validNumber) || sendBlocked || busy) return;

    const page = buildPageContext(includePageContext);
    if (page) details.page = page;

    setFormError('');
    let agent = selected;
    let outgoing = details;

    if (ai?.routeAndTriage) {
      setBusy(true);
      try {
        const result = await ai.routeAndTriage({
          name: details.name,
          subject: details.subject,
          message: details.message,
          agents: agentList.map((a) => (a.role ? { id: a.id, name: a.name, role: a.role } : { id: a.id, name: a.name })),
        });
        const routed = result.suggestedAgentId ? agentList.find((a) => a.id === result.suggestedAgentId) : undefined;
        if (routed) {
          agent = routed;
          setChosenId(routed.id);
          setRoutedId(routed.id);
        }
        if (result.refinedMessage?.trim()) outgoing = { ...details, message: result.refinedMessage.trim() };
        if (result.instantReply?.trim()) {
          setView({ kind: 'instant', reply: result.instantReply.trim(), details: outgoing, agent });
          return;
        }
      } catch (error) {
        // Triage is an extra. If it fails, the visitor still gets through.
      } finally {
        setBusy(false);
      }
    }
    await deliver(outgoing, agent);
  }

  async function answerInstant(resolved: boolean) {
    if (view.kind !== 'instant') return;
    const { reply, details, agent } = view;
    onDeflection?.({ reply, resolved, submission: buildSubmission(details, agent) });
    if (resolved) {
      setView({ kind: 'resolved' });
      return;
    }
    setView({ kind: 'form' });
    await deliver(details, agent);
  }

  const rootStyle = {
    ...(accentColor ? { '--wcr-accent': accentColor } : null),
    ...(offset?.x !== undefined ? { '--wcr-x': `${offset.x}px` } : null),
    ...(offset?.y !== undefined ? { '--wcr-y': `${offset.y}px` } : null),
    ...(zIndex !== undefined ? { zIndex } : null),
    ...style,
  } as CSSProperties;

  if (hidden || !revealed || pathHidden) return null;

  let picker: ReactNode = null;
  if (agentList.length > 1) {
    picker = (
      <fieldset className="wcr-agents">
        <legend>{text.chooseAgent}</legend>
        {agentList.map((agent) => (
          <label key={agent.id} className="wcr-agent">
            <input type="radio" name={`${id}-agent`} value={agent.id}
              checked={agent.id === selected?.id} onChange={() => setChosenId(agent.id)} />
            {agent.avatar
              ? <img className="wcr-avatar" src={agent.avatar} alt="" width="36" height="36" />
              : <span className="wcr-avatar" aria-hidden="true">{initials(agent.name)}</span>}
            <span className="wcr-agent-text">
              <span className="wcr-agent-name">{agent.name}</span>
              {agent.role && <span className="wcr-agent-role">{agent.role}</span>}
            </span>
            <Status online={statusOf(hoursFor(agent))} labels={text} />
          </label>
        ))}
      </fieldset>
    );
  }

  return (
    <div className={className ? `wcr-widget ${className}` : 'wcr-widget'} style={rootStyle}
      dir={dir === 'auto' ? undefined : dir}
      data-position={position} data-size={size} data-theme={theme}
      onKeyDown={(event) => {
        if (open && event.key === 'Escape') {
          event.stopPropagation();
          close();
        }
      }}>
      <section className="wcr-panel" id={`${id}-panel`} aria-labelledby={`${id}-title`} hidden={!open}>
        <div className="wcr-header">
          <div className="wcr-header-text">
            <h2 id={`${id}-title`}>{title}</h2>
            {agentList.length <= 1 && <Status online={selectedOnline} labels={text} />}
          </div>
          <button type="button" className="wcr-close" aria-label={text.close} onClick={close}>×</button>
        </div>
        <div className="wcr-body">
        {view.kind === 'live' && session && (
          <LiveChat session={session} labels={text} canHandoff={normalizePhoneNumber(agentList.find((a) => a.id === session.agentId)?.phoneNumber ?? phoneNumber ?? '') !== null}
            onSend={sendInThread} onRetry={retry} onHandoff={handoffTranscript} onEnd={endChat} />
        )}
        {view.kind === 'instant' && (
          <div className="wcr-instant" role="status">
            {routedId && <p className="wcr-routed">{text.routedTo.replace('{name}', agentList.find((a) => a.id === routedId)?.name ?? '')}</p>}
            <h3>{text.instantReplyTitle}</h3>
            <p className="wcr-instant-reply">{view.reply}</p>
            <div className="wcr-actions">
              <button type="button" className="wcr-primary" onClick={() => answerInstant(true)}>{text.solved}</button>
              <button type="button" className="wcr-secondary" onClick={() => answerInstant(false)}>{text.needHuman}</button>
            </div>
          </div>
        )}
        {view.kind === 'ready' && (
          <div className="wcr-instant" role="status">
            <p className="wcr-instant-reply">{text.handoffReady}</p>
            <a className="wcr-primary wcr-link-button" href={view.url} target="_blank" rel="noopener noreferrer"
              onClick={() => setView({ kind: 'form' })}>{text.openWhatsApp}</a>
          </div>
        )}
        {view.kind === 'resolved' && (
          <div className="wcr-instant" role="status">
            <p className="wcr-instant-reply">{text.resolved}</p>
            <button type="button" className="wcr-secondary" onClick={() => { setView({ kind: 'form' }); close(); }}>{text.close}</button>
          </div>
        )}
        <div hidden={view.kind !== 'form'}>
        <p className="wcr-hint" id={`${id}-hint`}>{hint}</p>
        {closed && <p className="wcr-offline" role="status">{offlineHours?.offlineMessage ?? text.offlineMessage}</p>}
        <form className="wcr-form" ref={formRef} aria-describedby={`${id}-hint`} aria-busy={busy || undefined} onSubmit={submit}>
          {picker}
          {routedId && view.kind === 'form' && (
            <p className="wcr-routed" role="status">{text.routedTo.replace('{name}', agentList.find((a) => a.id === routedId)?.name ?? '')}</p>
          )}
          {showName && (
            <label htmlFor={`${id}-name`}>{text.name}
              <input id={`${id}-name`} name="name" autoComplete="name" ref={nameRef} maxLength={120} required />
            </label>
          )}
          {showSubject && (
            <label htmlFor={`${id}-subject`}>{text.subject}
              <input id={`${id}-subject`} name="subject" maxLength={180} required ref={subjectRef} />
            </label>
          )}
          <label htmlFor={`${id}-message`}>{text.message}
            <textarea id={`${id}-message`} name="message" rows={3} maxLength={1000} required
              defaultValue={defaultMessage} ref={messageRef}
              onChange={(event) => { setMessageLength(event.target.value.trim().length); if (polish.error) setPolish({ busy: false, original: polish.original }); }} />
          </label>
          {ai?.polishMessage && (messageLength >= MIN_POLISH_LENGTH || polish.busy || polish.original !== undefined || polish.error) && (
            <div className="wcr-toolbar">
              <button type="button" className="wcr-tool" onClick={polishDraft} disabled={polish.busy} aria-busy={polish.busy || undefined}>
                {polish.busy ? text.polishing : text.polish}
              </button>
              {polish.original !== undefined && !polish.busy && (
                <button type="button" className="wcr-tool" onClick={undoPolish}>{text.undo}</button>
              )}
              <span className="wcr-sr-only" role="status">{polish.original !== undefined && !polish.busy ? text.polished : ''}</span>
              {polish.error && <span className="wcr-error" role="alert">{text.polishFailed}</span>}
            </div>
          )}
          {needsNumber && !validNumber && <p className="wcr-error" role="status">{text.invalidNumber}</p>}
          {formError && <p className="wcr-error" role="alert">{formError}</p>}
          <button className="wcr-primary" type="submit" disabled={(needsNumber && !validNumber) || sendBlocked || busy}>
            {busy ? text.thinking : submitLabel}
          </button>
        </form>
        </div>
        </div>
      </section>
      {greeting && !open && <p className="wcr-greeting">{greeting}</p>}
      <button className="wcr-primary wcr-launcher" data-variant={shape} type="button" ref={launcher}
        aria-expanded={open} aria-controls={`${id}-panel`}
        onClick={() => setOpen(!open)}>
        <svg className="wcr-icon" viewBox="0 0 24 24" width="24" height="24" fill="currentColor" aria-hidden="true" focusable="false">
          <path d={WHATSAPP_ICON_PATH} />
        </svg>
        {shape === 'icon' ? <span className="wcr-sr-only">{buttonLabel}</span> : buttonLabel}
        {showNotificationDot && !seen && <span className="wcr-dot" aria-hidden="true" />}
      </button>
    </div>
  );
}
