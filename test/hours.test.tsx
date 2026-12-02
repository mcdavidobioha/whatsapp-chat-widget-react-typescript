import { afterEach, describe, expect, it, vi } from 'vitest';
import { isOpenNow, type BusinessHoursConfig } from '../src/hours.js';

const weekdays: BusinessHoursConfig = {
  timezone: 'Africa/Lagos', // UTC+1, no DST
  schedule: { mon: ['09:00', '17:00'], tue: ['09:00', '17:00'], sat: null },
};
afterEach(() => vi.restoreAllMocks());

describe('isOpenNow', () => {
  it('is open inside a range and closed outside', () => {
    expect(isOpenNow(weekdays, new Date('2026-03-02T10:00:00+01:00'))).toBe(true); // Monday
    expect(isOpenNow(weekdays, new Date('2026-03-02T08:59:00+01:00'))).toBe(false);
    expect(isOpenNow(weekdays, new Date('2026-03-02T18:00:00+01:00'))).toBe(false);
  });

  it('includes the start and excludes the end', () => {
    expect(isOpenNow(weekdays, new Date('2026-03-02T09:00:00+01:00'))).toBe(true);
    expect(isOpenNow(weekdays, new Date('2026-03-02T16:59:00+01:00'))).toBe(true);
    expect(isOpenNow(weekdays, new Date('2026-03-02T17:00:00+01:00'))).toBe(false);
  });

  it('treats null and missing days as closed, and accepts full day names', () => {
    expect(isOpenNow(weekdays, new Date('2026-03-07T10:00:00+01:00'))).toBe(false); // Saturday: null
    expect(isOpenNow(weekdays, new Date('2026-03-04T10:00:00+01:00'))).toBe(false); // Wednesday: missing
    const named = { timezone: 'Africa/Lagos', schedule: { Monday: ['09:00', '17:00'] as [string, string] } };
    expect(isOpenNow(named, new Date('2026-03-02T10:00:00+01:00'))).toBe(true);
  });

  it('uses the schedule timezone, not the machine timezone', () => {
    const instant = new Date('2026-03-02T10:00:00+01:00'); // 09:00 UTC, 01:00 in Los Angeles
    expect(isOpenNow(weekdays, instant)).toBe(true);
    expect(isOpenNow({ ...weekdays, timezone: 'America/Los_Angeles' }, instant)).toBe(false);
  });

  it('follows daylight saving changes', () => {
    const newYork: BusinessHoursConfig = { timezone: 'America/New_York', schedule: { mon: ['09:00', '17:00'] } };
    // Mon 2026-03-02 is EST (UTC-5); Mon 2026-03-16 is EDT (UTC-4). 09:30 local in both.
    expect(isOpenNow(newYork, new Date('2026-03-02T14:30:00Z'))).toBe(true);
    expect(isOpenNow(newYork, new Date('2026-03-16T13:30:00Z'))).toBe(true);
    // 13:30Z is 09:30 EDT but would be 08:30 EST: closed before the change, open after.
    expect(isOpenNow(newYork, new Date('2026-03-02T13:30:00Z'))).toBe(false);
  });

  it('is always open when disabled', () => {
    expect(isOpenNow({ ...weekdays, enabled: false }, new Date('2026-03-07T03:00:00+01:00'))).toBe(true);
  });

  it('fails open and warns once for an invalid timezone or range', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const bad = { timezone: 'Mars/Olympus', schedule: { mon: ['09:00', '17:00'] as [string, string] } };
    expect(isOpenNow(bad, new Date('2026-03-02T10:00:00Z'))).toBe(true);
    expect(isOpenNow(bad, new Date('2026-03-02T10:00:00Z'))).toBe(true);
    expect(warn).toHaveBeenCalledTimes(1);
    const reversed = { timezone: 'UTC', schedule: { mon: ['17:00', '09:00'] as [string, string] } };
    expect(isOpenNow(reversed, new Date('2026-03-02T10:00:00Z'))).toBe(true);
    expect(warn).toHaveBeenCalledTimes(2);
  });
});
