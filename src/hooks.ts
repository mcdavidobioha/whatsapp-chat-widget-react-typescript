import { useEffect, useState } from 'react';

export interface ShowAfter {
  /** Wait this many milliseconds. */
  ms?: number;
  /** Wait until the visitor has scrolled this percentage of the page (0–100). */
  scrollPercent?: number;
}

/** Match a pathname against patterns where `*` matches any characters. */
export function matchesPath(pathname: string, patterns: readonly string[]) {
  return patterns.some((pattern) => {
    const source = pattern.split('*').map((part) => part.replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('.*');
    return new RegExp(`^${source}$`).test(pathname);
  });
}

export function usePathname(enabled: boolean) {
  const [pathname, setPathname] = useState('');
  useEffect(() => {
    if (!enabled) return;
    const update = () => setPathname(window.location.pathname);
    update();
    const w = window as unknown as { __wcrHistoryPatched?: boolean };
    if (!w.__wcrHistoryPatched) {
      w.__wcrHistoryPatched = true;
      for (const method of ['pushState', 'replaceState'] as const) {
        const original = window.history[method];
        window.history[method] = function (this: History, ...args: Parameters<History['pushState']>) {
          const result = original.apply(this, args);
          window.dispatchEvent(new Event('wcr:locationchange'));
          return result;
        };
      }
    }
    window.addEventListener('popstate', update);
    window.addEventListener('wcr:locationchange', update);
    return () => {
      window.removeEventListener('popstate', update);
      window.removeEventListener('wcr:locationchange', update);
    };
  }, [enabled]);
  return pathname;
}

export function useRevealed(showAfter: number | ShowAfter | undefined) {
  const rule = typeof showAfter === 'number' ? { ms: showAfter } : showAfter;
  const needed = rule !== undefined && ((rule.ms ?? 0) > 0 || (rule.scrollPercent ?? 0) > 0);
  const [revealed, setRevealed] = useState(!needed);
  const ms = rule?.ms ?? 0;
  const scrollPercent = rule?.scrollPercent ?? 0;
  useEffect(() => {
    if (!needed) return;
    let timeDone = ms <= 0;
    let scrollDone = scrollPercent <= 0;
    const check = () => { if (timeDone && scrollDone) setRevealed(true); };
    const timer = ms > 0 ? window.setTimeout(() => { timeDone = true; check(); }, ms) : undefined;
    const onScroll = () => {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      const percent = max <= 0 ? 100 : (window.scrollY / max) * 100;
      if (percent >= scrollPercent) { scrollDone = true; check(); }
    };
    if (scrollPercent > 0) {
      window.addEventListener('scroll', onScroll, { passive: true });
      onScroll();
    }
    check();
    return () => {
      if (timer) window.clearTimeout(timer);
      window.removeEventListener('scroll', onScroll);
    };
  }, [needed, ms, scrollPercent]);
  return revealed;
}

/** The current time, set after mount and refreshed every minute. `null` until mounted, so server and first client render match. */
export function useClock(enabled: boolean): Date | null {
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    if (!enabled) return;
    setNow(new Date());
    const timer = window.setInterval(() => setNow(new Date()), 60_000);
    return () => window.clearInterval(timer);
  }, [enabled]);
  return now;
}
