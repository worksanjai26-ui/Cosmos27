// Scans made with no connection (src/scanQueue.ts): kept, sent again, and never dropped silently.
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';

const store = new Map();
globalThis.localStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)) };
const { addPending, pendingScans, removePending, sendPending, isNetworkError, isSignInError, withTimeout } = await import('../src/scanQueue.ts');

const scan = (over = {}) => ({ uid: 'staff', code: 'QR', id: 'COS27-1001', name: 'A', mode: 'entry', eventId: null, day: 0, present: true, wasMarked: false, ...over });
const offline = () => Promise.reject({ code: '', message: 'TypeError: Failed to fetch' });
const explain = (e) => e.message;
beforeEach(() => ['staff', 'someone-else'].forEach((u) => pendingScans(u).forEach((s) => removePending(s.key))));

test('offline scans stay until the server has them', async () => {
  addPending(scan());
  addPending(scan({ id: 'COS27-1002' }));
  await sendPending('staff', offline, explain, () => assert.fail('nothing was sent'));
  assert.equal(pendingScans('staff').length, 2);
  const sent = [];
  await sendPending('staff', async (s) => ({ status: 'marked', attendance_id: s.id }), explain, (s, r) => sent.push([s.id, r.attendance_id]));
  assert.deepEqual(sent, [['COS27-1001', 'COS27-1001'], ['COS27-1002', 'COS27-1002']]);
  assert.equal(pendingScans('staff').length, 0);
});

test('a lapsed sign-in keeps the scan; another account never sends it', async () => {
  addPending(scan());
  await sendPending('staff', () => Promise.reject({ code: '42501', message: 'permission denied' }), explain, () => assert.fail());
  await sendPending('someone-else', () => assert.fail(), explain, () => assert.fail());
  assert.equal(pendingScans('staff').length, 1);
});

test('a refused scan stays, with the reason, and is not sent again', async () => {
  addPending(scan());
  addPending(scan({ mode: 'event', eventId: 'paper' }));
  await sendPending('staff', (s) => (s.mode === 'entry' ? Promise.reject({ code: 'P0001', message: 'You are not on the staff list.' }) : Promise.resolve({ status: 'not-registered' })), explain, () => {});
  assert.deepEqual(pendingScans('staff').map((s) => s.failed), ['You are not on the staff list.', 'Not registered for this event.']);
  await sendPending('staff', () => assert.fail(), explain, () => {});
});

test('an undo made while the scan is being sent is kept and sent next', async () => {
  addPending(scan());
  await sendPending('staff', async () => { addPending(scan({ present: false })); return { status: 'marked' }; }, explain, () => assert.fail('the older answer was replaced'));
  const left = pendingScans('staff');
  assert.equal(left.length, 1);
  assert.equal(left[0].present, false);
  removePending(left[0].key);
  assert.equal(pendingScans('staff').length, 0);
});

test('connection problems are told apart from refusals', async () => {
  for (const message of ['TypeError: Failed to fetch', 'TypeError: Load failed', 'NetworkError when attempting to fetch resource.', 'The request timed out']) assert.ok(isNetworkError({ code: '', message }), message);
  assert.ok(isNetworkError({ code: 'PGRST002' }) && isNetworkError({ code: '57014' }));
  assert.ok(!isNetworkError({ code: 'P0001', message: 'Unreadable QR code.' }) && !isNetworkError({ code: '42501' }));
  assert.ok(isSignInError({ code: '42501' }) && isSignInError({ code: 'PGRST301' }) && !isSignInError({ code: 'P0001' }));
  await assert.rejects(withTimeout(new Promise(() => {}), 10), isNetworkError);
});
