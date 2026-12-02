export interface PageContextOptions {
  /** Include the page URL (origin and path only; the query string and hash are never included). @default true */
  includeUrl?: boolean;
  /** Include the page title. @default true */
  includeTitle?: boolean;
  /** Include `utm_*` parameters from the query string. @default true */
  includeUtm?: boolean;
  /** Include the referring page (origin and path only). @default false */
  includeReferrer?: boolean;
  /** Label for the title line. @default "Page" */
  label?: string;
}

const UTM_KEYS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content'] as const;
type UtmKey = (typeof UTM_KEYS)[number];

export interface PageContext {
  title?: string;
  url?: string;
  utm: Partial<Record<UtmKey, string>>;
  referrer?: string;
  /** The formatted footer appended to the message. */
  text: string;
}

export interface PageEnvironment {
  href: string;
  title: string;
  referrer: string;
}

function clean(value: string, max = 150) {
  return value.replace(/[\u0000-\u001f\u007f]+/g, ' ').trim().slice(0, max);
}

function originAndPath(value: string) {
  try {
    const url = new URL(value);
    return url.origin === 'null' ? '' : `${url.origin}${url.pathname}`;
  } catch {
    return '';
  }
}

/** Build the page-context footer. Returns undefined when disabled or when there is nothing to report. */
export function buildPageContext(
  option: boolean | PageContextOptions | undefined,
  env: PageEnvironment | undefined = typeof window === 'undefined'
    ? undefined
    : { href: window.location.href, title: document.title, referrer: document.referrer },
): PageContext | undefined {
  if (!option || !env) return undefined;
  const options: PageContextOptions = option === true ? {} : option;
  const { includeUrl = true, includeTitle = true, includeUtm = true, includeReferrer = false, label = 'Page' } = options;

  const context: PageContext = { utm: {}, text: '' };
  const lines: string[] = [];

  if (includeTitle && env.title.trim()) {
    context.title = clean(env.title);
    lines.push(`${clean(label, 40) || 'Page'}: ${context.title}`);
  }
  if (includeUrl) {
    const url = originAndPath(env.href);
    if (url) {
      context.url = url;
      lines.push(`URL: ${url}`);
    }
  }
  if (includeUtm) {
    try {
      const params = new URL(env.href).searchParams;
      for (const key of UTM_KEYS) {
        const value = params.get(key);
        if (value) context.utm[key] = clean(value, 100);
      }
    } catch {
      // Ignore an unparseable URL.
    }
    const { utm_source, utm_campaign, utm_medium, utm_term, utm_content } = context.utm;
    const source = [utm_source, utm_campaign].filter(Boolean).join(' / ');
    if (source) lines.push(`Source: ${source}`);
    const extra = [
      utm_medium && `medium=${utm_medium}`,
      utm_term && `term=${utm_term}`,
      utm_content && `content=${utm_content}`,
    ].filter(Boolean);
    if (extra.length) lines.push(`UTM: ${extra.join(', ')}`);
  }
  if (includeReferrer) {
    const referrer = originAndPath(env.referrer);
    if (referrer) {
      context.referrer = referrer;
      lines.push(`Referrer: ${referrer}`);
    }
  }

  if (!lines.length) return undefined;
  context.text = `---\n${lines.join('\n')}`;
  return context;
}
