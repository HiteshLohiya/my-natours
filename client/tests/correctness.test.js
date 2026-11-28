import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nextDeparture, upcomingDepartureLabel } from '../src/services/departures.js';
import { validateNewPassword, passwords } from '../src/services/passwords.js';

test('new passwords enforce UTF-8 bytes, including Unicode boundary and matching forms', () => {
  for (const value of ['a'.repeat(72), 'é'.repeat(36), '🔐'.repeat(18)]) validateNewPassword(value);
  for (const value of ['a'.repeat(73), 'é'.repeat(36) + 'a', '🔐'.repeat(18) + 'a']) {
    assert.throws(() => validateNewPassword(value), /72 UTF-8 bytes/);
    const form = new FormData();
    form.set('password', value);
    form.set('passwordConfirm', value);
    assert.throws(() => passwords(form), /72 UTF-8 bytes/);
  }
  const form = new FormData();
  form.set('password', 'ValidFixture123');
  form.set('passwordConfirm', 'DifferentFixture123');
  assert.throws(() => passwords(form), /must match/);
});

test('next departure selects the earliest valid future timestamp without mutating stored order', () => {
  const now = Date.parse('2026-11-28T00:00:00Z');
  const dates = ['2027-08-05T09:00:00Z', 'invalid', null, '', '2025-03-20T10:00:00Z',
    '2027-03-20T10:00:00Z', '2027-08-12T09:00:00Z'];
  const original = [...dates];
  assert.equal(nextDeparture(dates, now).toISOString(), '2027-03-20T10:00:00.000Z');
  assert.equal(upcomingDepartureLabel(dates, now), 'March 2027');
  assert.deepEqual(dates, original);
  assert.equal(nextDeparture([new Date(now)], now).getTime(), now);
  assert.equal(nextDeparture(dates, Date.parse('2027-08-06T00:00:00Z')).toISOString(), '2027-08-12T09:00:00.000Z');
  for (const values of [undefined, null, [], ['bad', null, false, 0], ['2020-01-01']]) {
    assert.equal(nextDeparture(values, now), null);
    assert.equal(upcomingDepartureLabel(values, now), 'No upcoming departures');
  }
});
