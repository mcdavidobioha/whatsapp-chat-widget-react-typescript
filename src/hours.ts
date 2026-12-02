export interface BusinessHoursConfig {
  /** Set to false to ignore the schedule and always show as open. @default true */
  enabled?: boolean;
  /** IANA timezone of the schedule, e.g. `Africa/Lagos`. */
  timezone: string;
  /**
   * Opening hours per day as `["09:00", "17:00"]` (24h, start inclusive, end exclusive), or `null` for closed.
   * Keys are day names or their first three letters, e.g. `mon` or `monday`. A missing day is closed.
   */
  schedule: Record<string, [string, string] | null>;
  /** Shown when outside hours. */
  offlineMessage?: string;
  /** When false, sending is disabled while closed. @default true */
  allowOfflineMessages?: boolean;
}

const DAYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'] as const;
const warned = new Set<string>();

function warnOnce(message: string) {
  if (warned.has(message)) return;
  warned.add(message);
  console.warn(`[whatsapp-chat-widget-react] ${message}`);
}

function toMinutes(value: string): number | null {
  const match = /^(\d{1,2}):(\d{2})$/.exec(value.trim());
  if (!match) return null;
  const minutes = Number(match[1]) * 60 + Number(match[2]);
  return Number(match[2]) < 60 && minutes <= 24 * 60 ? minutes : null;
}

function normalizeDay(key: string) {
  return key.trim().slice(0, 3).toLowerCase();
}

/** Whether the schedule is open at `now`. A broken schedule or timezone fails open, with one console warning. */
export function isOpenNow(hours: BusinessHoursConfig, now: Date = new Date()): boolean {
  if (hours.enabled === false) return true;
  let weekday: string;
  let minutesNow: number;
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: hours.timezone,
      weekday: 'short',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    }).formatToParts(now);
    const get = (type: string) => parts.find((part) => part.type === type)?.value ?? '';
    weekday = get('weekday').toLowerCase().slice(0, 3);
    minutesNow = Number(get('hour')) * 60 + Number(get('minute'));
  } catch {
    warnOnce(`Invalid businessHours.timezone "${hours.timezone}". Treating the business as open.`);
    return true;
  }
  if (!DAYS.includes(weekday as (typeof DAYS)[number])) return true;

  const entry = Object.entries(hours.schedule).find(([key]) => normalizeDay(key) === weekday);
  if (!entry || entry[1] === null || entry[1] === undefined) return false;
  const [start, end] = entry[1];
  const from = toMinutes(start);
  const to = toMinutes(end);
  if (from === null || to === null || to <= from) {
    warnOnce(`Invalid businessHours.schedule range for "${entry[0]}". Treating the business as open.`);
    return true;
  }
  return minutesNow >= from && minutesNow < to;
}
