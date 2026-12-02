import { describe, expect, it } from 'vitest';
import { buildPageContext } from '../src/pageContext.js';
import { defaultMessageTemplate } from '../src/message.js';

const env = {
  href: 'https://shop.example.com/pricing?utm_source=newsletter&utm_medium=email&utm_campaign=spring&utm_term=crm&utm_content=hero&token=secret#plans',
  title: 'Pricing | Shop',
  referrer: 'https://google.com/search?q=private',
};

describe('buildPageContext', () => {
  it('returns nothing when disabled', () => {
    expect(buildPageContext(false, env)).toBeUndefined();
    expect(buildPageContext(undefined, env)).toBeUndefined();
  });

  it('builds the default footer with title, url and utm, without query or hash', () => {
    const page = buildPageContext(true, env)!;
    expect(page.text).toBe([
      '---',
      'Page: Pricing | Shop',
      'URL: https://shop.example.com/pricing',
      'Source: newsletter / spring',
      'UTM: medium=email, term=crm, content=hero',
    ].join('\n'));
    expect(page.text).not.toContain('token');
    expect(page.text).not.toContain('plans');
    expect(page.utm).toEqual({
      utm_source: 'newsletter', utm_medium: 'email', utm_campaign: 'spring', utm_term: 'crm', utm_content: 'hero',
    });
  });

  it('honours the include flags and label, and adds the referrer only when asked', () => {
    const page = buildPageContext({ includeUrl: false, includeUtm: false, includeReferrer: true, label: 'Visiting' }, env)!;
    expect(page.text).toBe('---\nVisiting: Pricing | Shop\nReferrer: https://google.com/search');
  });

  it('strips control characters so values cannot inject extra lines', () => {
    const page = buildPageContext(true, { ...env, title: 'Hi\nSource: fake', href: 'https://a.com/?utm_source=x%0Ay' })!;
    expect(page.text.split('\n')).toHaveLength(4);
    expect(page.text).toContain('Page: Hi Source: fake');
  });

  it('returns nothing when there is nothing to report', () => {
    expect(buildPageContext({ includeUrl: false, includeTitle: false, includeUtm: false }, env)).toBeUndefined();
    expect(buildPageContext(true, { href: 'not a url', title: '', referrer: '' })).toBeUndefined();
  });

  it('is appended after the message by the default template', () => {
    const page = buildPageContext({ includeUtm: false }, env)!;
    expect(defaultMessageTemplate({ name: '', subject: '', message: 'Hello', page }))
      .toBe('Hello\n\n---\nPage: Pricing | Shop\nURL: https://shop.example.com/pricing');
  });
});
