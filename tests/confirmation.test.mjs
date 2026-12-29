// Runs the send-confirmation Edge Function with a stand-in for Gmail and the database: no e-mail leaves this computer.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const box = [], noted = [];
let refuse = null, denied = false;
const env = { SUPABASE_URL: 'https://db.test', SITE_URL: 'https://site.test/', GMAIL_USER: 'fest@x.test', GMAIL_APP_PASSWORD: 'abcd efgh' };
globalThis.Deno = { env: { get: (k) => env[k] }, serve: () => {} };
globalThis.__mail = { createTransport: (o) => { box.transport = o; return { sendMail: async (m) => { if (refuse?.(m)) throw Object.assign(new Error('no'), { code: refuse(m) }); box.push(m); } }; } };
globalThis.__qr = require('qrcode');
const person = (n, more = {}) => ({ user_id: `u${n}`, name: `P${n}`, email: `p${n}@x.test`, optimus_id: `COS27-000${n}`, token: `COSMOS27-T${n}`, leader: n === 1, sent: false,
  events: [{ title: 'CosmoHack', kind: 'hackathon', day: 0 }], ...more });
let data;
globalThis.fetch = async (url, o) => {
  const fn = url.split('/').pop(), args = JSON.parse(o.body);
  assert.equal(o.headers.Authorization, 'Bearer caller');   // always the caller's own rights
  if (denied) return new Response(JSON.stringify({ message: 'Not allowed.' }), { status: 400 });
  if (fn === 'admin_confirmation_sent') { noted.push(args.p_user); return Response.json({ ok: true }); }
  return Response.json(data);
};
const dir = mkdtempSync(join(tmpdir(), 'cosmos-mail-')), file = join(dir, 'fn.ts');
writeFileSync(file, readFileSync(new URL('../supabase/functions/send-confirmation/index.ts', import.meta.url), 'utf8')
  .replace(/import nodemailer from .*/, 'const nodemailer = globalThis.__mail;').replace(/import QRCode from .*/, 'const QRCode = globalThis.__qr;'));
const { handle } = await import(pathToFileURL(file).href);
rmSync(dir, { recursive: true });
const call = async (body) => (await handle(new Request('https://fn.test', { method: 'POST', headers: { authorization: 'Bearer caller', apikey: 'k' }, body: JSON.stringify(body) }))).json();
const clear = () => { box.length = 0; noted.length = 0; };

test('every member gets their own QR; payment details go to the leader only; names cannot add HTML', async () => {
  data = { pass: 'hackathon', day: null, team_name: '<b>Nova</b>', amount: 1178, utr: '123456789012', people: [person(1), person(2)] };
  assert.deepEqual(await call({ id: 'r' }), { sent: ['p1@x.test', 'p2@x.test'], failed: [] });
  assert.deepEqual([box.transport.port, box.transport.auth.pass], [465, 'abcdefgh']);
  assert.deepEqual(noted, ['u1', 'u2']);
  assert.ok(box[0].html.includes('123456789012') && box[0].html.includes('1,178') && !box[1].html.includes('123456789012') && !box[1].text.includes('123456789012'));
  assert.ok(!box[0].html.includes('<b>Nova') && box[0].html.includes('CosmoHack') && box[0].html.includes('https://site.test/#mypass'));
  assert.equal(box[0].attachments[0].content.subarray(1, 4).toString(), 'PNG');
  assert.notDeepEqual(box[0].attachments[0].content, box[1].attachments[0].content);
});
test('a second press reaches only those not e-mailed yet, unless sent again on purpose', async () => {
  clear(); data.people = [person(1, { sent: true }), person(2)];
  assert.deepEqual((await call({ id: 'r' })).sent, ['p2@x.test']);
  assert.equal((await call({ id: 'r', again: true })).sent.length, 2);
});
test('failures are reported and not noted as sent; non-admins and a missing Gmail account send nothing', async () => {
  clear(); data.people = [person(1), person(2)];
  refuse = (m) => m.to === 'p1@x.test' && 'EENVELOPE';
  assert.deepEqual(await call({ id: 'r' }), { sent: ['p2@x.test'], failed: ['p1@x.test'] });
  assert.deepEqual(noted, ['u2']);
  refuse = () => 'EAUTH';
  assert.match((await call({ id: 'r' })).error, /Gmail refused/);
  refuse = null; clear(); denied = true;
  assert.equal((await call({ id: 'r' })).error, 'Not allowed.');
  denied = false; delete env.GMAIL_USER;
  assert.match((await call({ id: 'r' })).error, /not set up/);
  assert.equal(box.length, 0);
});
if (process.env.MAIL_PREVIEW) test('preview', async () => {
  env.GMAIL_USER = 'fest@x.test'; clear();
  data = { pass: 'twoday', day: null, team_name: null, amount: 471, utr: '123456789012', people: [person(1, { name: 'TESTER T', events: [
    { title: 'Poster Presentation', kind: 'presentation', day: 0 }, { title: 'CyberMotion Workshop', kind: 'workshop', day: 0 }, { title: 'IPL Auction', kind: 'nontech', day: 0 },
    { title: 'Paper Presentation', kind: 'presentation', day: 1 }, { title: 'DataVerse Workshop', kind: 'workshop', day: 1 }, { title: 'Free Fire', kind: 'nontech', day: 1 }] })] };
  await call({ id: 'r' });
  writeFileSync(process.env.MAIL_PREVIEW, box[0].html.replace('cid:entry-qr', 'data:image/png;base64,' + box[0].attachments[0].content.toString('base64')));
});
