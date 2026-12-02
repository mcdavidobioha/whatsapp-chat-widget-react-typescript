'use client';

import {
  useEffect, useId, useInsertionEffect, useRef, useState,
  type CSSProperties, type FormEvent, type ReactNode,
} from 'react';
import { useClock, usePathname, useRevealed, matchesPath, type ShowAfter } from './hooks.js';
import { WHATSAPP_ICON_PATH } from './core/icon.js';
import { widgetCss } from './core/styles.js';
import type {
  BusinessHoursConfig, MessageDetails, PageContextOptions, WhatsAppAgent, WhatsAppChatLabels,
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
  /** Override built-in text, for translations. Keys: name, subject, message, close, fillAll, invalidNumber, online, offline, offlineMessage, chooseAgent. */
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
  /** Inject the widget CSS automatically. Set to false to import `whatsapp-chat-widget-react/styles.css` yourself. @default true */
  injectStyles?: boolean;
}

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
  injectStyles: shouldInjectStyles = true,
}: WhatsAppChatProps) {
  const controlled = isOpen !== undefined;
  const [innerOpen, setInnerOpen] = useState(defaultOpen);
  const open = controlled ? isOpen : innerOpen;
  const [formError, setFormError] = useState('');
  const [chosenId, setChosenId] = useState<string>();
  const [seen, setSeen] = useState(defaultOpen);
  const launcher = useRef<HTMLButtonElement>(null);
  const firstInput = useRef<HTMLInputElement & HTMLTextAreaElement>(null);
  const id = useId();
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
  const selectedOnline = statusOf(hoursFor(selected));
  const closed = selectedOnline === false;
  const offlineHours = hoursFor(selected);
  const sendBlocked = closed && offlineHours?.allowOfflineMessages === false;

  useInsertionEffect(() => {
    if (shouldInjectStyles) injectStyles();
  }, [shouldInjectStyles]);

  useEffect(() => {
    if (open) {
      setSeen(true);
      firstInput.current?.focus();
    }
  }, [open]);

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

  function submit(event: FormEvent<HTMLFormElement>) {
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
    if (!validNumber || sendBlocked) return;

    const page = buildPageContext(includePageContext);
    if (page) details.page = page;

    setFormError('');
    if (selected) onSend?.(details, selected);
    else onSend?.(details);
    window.open(createWhatsAppUrl(targetNumber, details, messageTemplate), '_blank', 'noopener,noreferrer');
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
        <p className="wcr-hint" id={`${id}-hint`}>{hint}</p>
        {closed && <p className="wcr-offline" role="status">{offlineHours?.offlineMessage ?? text.offlineMessage}</p>}
        <form className="wcr-form" aria-describedby={`${id}-hint`} onSubmit={submit}>
          {picker}
          {showName && (
            <label htmlFor={`${id}-name`}>{text.name}
              <input id={`${id}-name`} name="name" autoComplete="name" ref={firstInput} maxLength={120} required />
            </label>
          )}
          {showSubject && (
            <label htmlFor={`${id}-subject`}>{text.subject}
              <input id={`${id}-subject`} name="subject" maxLength={180} required ref={showName ? undefined : firstInput} />
            </label>
          )}
          <label htmlFor={`${id}-message`}>{text.message}
            <textarea id={`${id}-message`} name="message" rows={3} maxLength={1000} required
              defaultValue={defaultMessage} ref={showName || showSubject ? undefined : firstInput} />
          </label>
          {!validNumber && <p className="wcr-error" role="status">{text.invalidNumber}</p>}
          {formError && <p className="wcr-error" role="alert">{formError}</p>}
          <button className="wcr-primary" type="submit" disabled={!validNumber || sendBlocked}>{submitLabel}</button>
        </form>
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
