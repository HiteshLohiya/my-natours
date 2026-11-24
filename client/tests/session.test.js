import { test } from 'node:test';
import assert from 'node:assert/strict';
import axios from 'axios';
import { createSession } from '../src/services/session.js';

function fixture() {
  const user = { name: 'Explorer' };
  const client = axios.create();
  let status = 200;
  client.defaults.adapter = async config => {
    if (status !== 200) throw Object.assign(new Error('Request failed'), {
      config, response: status ? { status } : undefined,
    });
    return { status, config, data: { data: { user, data: user } } };
  };
  return { user, session: createSession(client), client, respond(code) { status = code; } };
}

test('cookie restoration, temporary failure, retry and protected 401', async () => {
  const f = fixture();
  await f.session.restore();
  assert.deepEqual(f.session.snapshot().user, f.user);
  f.respond(0);
  await f.session.restore();
  assert.equal(f.session.snapshot().unavailable, true);
  assert.deepEqual(f.session.snapshot().user, f.user);
  f.respond(200);
  await f.session.restore();
  assert.equal(f.session.snapshot().unavailable, false);
  f.respond(401);
  await assert.rejects(f.client.get('/bookings/my-tours'));
  assert.deepEqual(f.session.snapshot(), { user: null, loading: false, unavailable: false });
});

test('failed logout preserves user until logout succeeds', async () => {
  const f = fixture();
  await f.session.login('test@example.invalid', 'fixture');
  f.respond(503);
  await assert.rejects(f.session.logout());
  assert.deepEqual(f.session.snapshot().user, f.user);
  f.respond(200);
  await f.session.logout();
  assert.equal(f.session.snapshot().user, null);
});

test('failed credentials do not invalidate a separate authenticated session', async () => {
  const f = fixture();
  await f.session.restore();
  f.respond(401);
  await assert.rejects(f.session.login('test@example.invalid', 'fixture'));
  assert.deepEqual(f.session.snapshot().user, f.user);
  await f.session.restore();
  assert.equal(f.session.snapshot().user, null);
});

test('a late session restore cannot replace a newer login', async () => {
  const f = fixture();
  let release;
  let started;
  const waiting = new Promise(resolve => { started = resolve; });
  f.client.defaults.adapter = config => {
    const reply = name => ({ status: 200, config, data: { data: { user: { name }, data: { name } } } });
    if (config.url === '/users/login') return Promise.resolve(reply('New explorer'));
    started();
    return new Promise(resolve => { release = () => resolve(reply('Previous explorer')); });
  };
  const old = f.session.restore();
  await waiting;
  await f.session.login('new@example.invalid', 'fixture');
  release();
  await old;
  assert.equal(f.session.snapshot().user.name, 'New explorer');
});

test('profile, password change and reset adopt the private user representation', async () => {
  const f = fixture();
  for (const update of [() => f.session.updateProfile({ name: 'Explorer' }),
    () => f.session.changePassword({}), () => f.session.resetPassword('fixture', {})]) {
    await update();
    assert.deepEqual(f.session.snapshot().user, f.user);
  }
  f.respond(401);
  await assert.rejects(f.session.changePassword({}));
  assert.deepEqual(f.session.snapshot().user, f.user);
});
