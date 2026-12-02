import assert from 'node:assert/strict';
import test from 'node:test';
import { createWhatsAppUrl, normalizePhoneNumber } from '../dist/message.js';

test('preserves punctuation, casing, emoji, and line breaks without adding URL parameters', () => {
  const details = { name: 'Ada & Co.', subject: 'Order #42?', message: 'Hi! 😊\nA+B = 100% & next line.' };
  const url = new URL(createWhatsAppUrl('+12025550123', details));
  assert.equal(url.origin, 'https://wa.me');
  assert.equal(url.pathname, '/12025550123');
  assert.deepEqual([...url.searchParams], [
    ['text', 'Name: Ada & Co.\nSubject: Order #42?\n\nHi! 😊\nA+B = 100% & next line.'],
  ]);
  assert.equal(url.hash, '');
});

test('allows digits with an optional leading plus and rejects invalid phone values', () => {
  assert.equal(normalizePhoneNumber('  +2348012345678  '), '2348012345678');
  assert.equal(normalizePhoneNumber('12025550123'), '12025550123');
  for (const invalid of ['012025550123', '12025', '1-202-555-0123', '1234567890123456', '1234567?a=b']) {
    assert.equal(normalizePhoneNumber(invalid), null);
    assert.throws(() => createWhatsAppUrl(invalid, { name: '', subject: '', message: '' }), TypeError);
  }
});

test('omits empty name and subject lines and supports a custom template', () => {
  const only = new URL(createWhatsAppUrl('+12025550123', { name: '', subject: '', message: 'Hello' }));
  assert.equal(only.searchParams.get('text'), 'Hello');
  const custom = new URL(createWhatsAppUrl('+12025550123', { name: 'Ada', subject: 'Hi', message: 'Yo' }, (d) => `${d.name}: ${d.message}`));
  assert.equal(custom.searchParams.get('text'), 'Ada: Yo');
});
