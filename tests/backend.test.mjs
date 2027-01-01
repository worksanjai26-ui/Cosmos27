// Runs supabase/schema.sql in an in-process Postgres (PGlite) and checks the rules that matter:
// access control, one place per person per event, pass limits, QR scanning and attendance.
// Supabase's own pieces (the auth schema, the anon / authenticated roles) are stood in for below.
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { isKpr } from '../src/schedule.ts';
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto';

const db = new PGlite({ extensions: { pgcrypto } });

const SHIM = `
  create schema auth;
  create table auth.users (id uuid primary key);
  create function auth.jwt() returns jsonb language sql stable as
    $$ select coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{}')::jsonb $$;
  create function auth.uid() returns uuid language sql stable as
    $$ select nullif(auth.jwt() ->> 'sub', '')::uuid $$;
  create schema extensions;
  create role anon nologin; create role authenticated nologin;
  grant usage on schema public, auth, extensions to anon, authenticated;
  -- no default privileges: like a new Supabase project, the schema must grant table access itself
`;

const users = {};
let n = 0;
const addUser = async (key, email) => {
  const id = `00000000-0000-4000-8000-${String(++n).padStart(12, '0')}`;
  await db.query('insert into auth.users (id) values ($1)', [id]);
  users[key] = { id, email };
};

// Runs a query as a signed-in Supabase user (or as nobody when `who` is null).
const as = async (who, sql, params = [], asOwner = false) => {
  await db.exec('reset role');
  if (who) {
    const u = users[who];
    await db.query(`select set_config('request.jwt.claims', $1, false)`, [JSON.stringify({ sub: u.id, email: u.email, role: 'authenticated', app_metadata: u.app ?? { provider: 'google', providers: ['google'] } })]);
    if (!asOwner) await db.exec('set role authenticated');
  } else {
    await db.exec(`select set_config('request.jwt.claims', '', false)`);
    await db.exec('set role anon');
  }
  try {
    return (await db.query(sql, params)).rows;
  } finally {
    await db.exec('reset role');
  }
};
const rpc = async (who, fn, ...args) => {
  const ph = args.map((_, i) => `$${i + 1}`).join(', ');
  // nobody may call submit_registration directly, so its rules are tested as the paid booking runs it: with the owner's rights
  const rows = await as(who, `select public.${fn}(${ph}) as r`, args, fn === 'submit_registration');
  return rows[0].r;
};
const fails = (promise, re) => assert.rejects(promise, re);

before(async () => {
  await db.exec(SHIM);
  await db.exec(readFileSync(new URL('../supabase/schema.sql', import.meta.url), 'utf8'));
  await db.exec(`insert into public.staff values
    ('gate@kpr.test', 'gate', '{}'),
    ('quiz@kpr.test', 'coordinator', '{quiz-fun}'),
    ('hack@kpr.test', 'coordinator', '{hackathon}')`);
  for (const [k, e] of [['asha', 'asha@x.test'], ['ben', 'ben@x.test'], ['cara', 'cara@x.test'], ['dev', 'dev@x.test'], ['eli', 'eli@x.test'],
    ['admin', 'srsanthosh7117@gmail.com'], ['gate', 'gate@kpr.test'], ['quiz', 'quiz@kpr.test'], ['hack', 'hack@kpr.test'], ['rando', 'rando@x.test']]) {
    await addUser(k, e);
  }
  for (const [k, name] of [['asha', 'ASHA R'], ['ben', 'BEN K'], ['cara', 'CARA S'], ['dev', 'DEV P'], ['eli', 'ELI M']]) {
    await rpc(k, 'issue_optimus_id', name, '9876543210', 'PSG TECH');
  }
});

const idOf = async (k) => (await as('admin', 'select optimus_id from public.profiles where user_id = $1', [users[k].id]))[0].optimus_id;

test('Cosmos IDs are random 1001-9999, issued once, never shared, and names must be capitals', async () => {
  const ids = await Promise.all(['asha', 'ben', 'cara', 'dev', 'eli'].map(idOf));
  for (const id of ids) {
    assert.match(id, /^COS27-\d{4}$/);
    const n = Number(id.slice(6));
    assert.ok(n >= 1001 && n <= 9999, id);
  }
  assert.equal(new Set(ids).size, ids.length);
  // asking again keeps the same ID
  assert.equal((await rpc('asha', 'issue_optimus_id', 'SOMEONE ELSE', '1234567', 'X')).optimus_id, ids[0]);
  await addUser('zed', 'zed@x.test');
  await fails(rpc('zed', 'issue_optimus_id', 'lower case', '9876543210', 'PSG TECH'), /CAPITAL/);
  await fails(rpc('zed', 'issue_optimus_id', 'ZED Z', '12', 'KPR'), /mobile number/);   // phone: 10 digits (or +91 and 10)
  await fails(as(null, `select public.issue_optimus_id('A','1','K')`), /permission denied/);   // signed-out callers cannot call it
});

test('a number is reused only after its participant is deleted; when all are taken, sign-up stops', async () => {
  // fill every free number with placeholder participants, leaving exactly one: 5000
  await db.exec(`
    insert into auth.users (id) select gen_random_uuid() from generate_series(1, 9000);
    with free as (
      select n, row_number() over () as r from generate_series(1001, 9999) n
      where n <> 5000 and not exists (select 1 from public.profiles where optimus_id = 'COS27-' || n)),
    spare as (
      select u.id, row_number() over () as r from auth.users u where not exists (select 1 from public.profiles p where p.user_id = u.id))
    insert into public.profiles (user_id, optimus_id, name, email, phone, college)
    select s.id, 'COS27-' || f.n, 'FILLER', 'filler@x.test', '0000000', 'X' from free f join spare s using (r);`);
  await addUser('last', 'last@x.test');
  assert.equal((await rpc('last', 'issue_optimus_id', 'LAST ONE', '9876543210', 'PSG TECH')).optimus_id, 'COS27-5000');
  await addUser('late', 'late@x.test');
  await fails(rpc('late', 'issue_optimus_id', 'TOO LATE', '9876543210', 'PSG TECH'), /All Cosmos IDs are taken/);

  // deleting a participant frees their number for the next person
  const freed = (await db.query(`select optimus_id from public.profiles where name = 'FILLER' limit 1`)).rows[0].optimus_id;
  await db.query(`delete from public.profiles where optimus_id = $1`, [freed]);
  assert.equal((await rpc('late', 'issue_optimus_id', 'TOO LATE', '9876543210', 'PSG TECH')).optimus_id, freed);

  await db.exec(`delete from public.profiles where name in ('FILLER', 'LAST ONE', 'TOO LATE');
                 delete from auth.users u where not exists (select 1 from public.profiles p where p.user_id = u.id)
                   and u.id not in (${Object.values(users).map((u) => `'${u.id}'`).join(',')})`);
});

test('strangers see nothing; people see only their own rows; admins see all', async () => {
  assert.deepEqual(await as(null, 'select * from public.events limit 1').then((r) => r.length), 1);   // events are public
  await fails(as(null, 'select * from public.profiles'), /permission denied/);
  await fails(as(null, 'select * from public.attendance'), /permission denied/);
  await fails(as(null, 'select * from public.staff'), /permission denied/);
  assert.equal((await as('asha', 'select * from public.profiles')).length, 1);
  assert.equal((await as('admin', 'select * from public.profiles')).length, 5);
  await fails(as('asha', `update public.profiles set name = 'X'`), /permission denied/);
  await fails(as('asha', `insert into public.attendance (user_id, kind, day, scanned_by) values ($1, 'entry', 0, 'me')`, [users.asha.id]), /permission denied/);
  await fails(as('asha', 'select * from public.app_secrets'), /permission denied/);
  await fails(as('asha', 'select * from public.staff where email = $1', ['x']).then(() => as('asha', `insert into public.staff values ('asha@x.test','admin','{}')`)), /permission denied/);
});

test('hackathon: team of 3-4, names must match, one team per person', async () => {
  const [b, c] = [await idOf('ben'), await idOf('cara')];
  assert.deepEqual(await rpc('asha', 'check_members', 'hackathon', JSON.stringify([{ id: b, name: 'BEN K' }, { id: c, name: 'WRONG' }, { id: 'nope', name: '' }])),
    ['ok', 'name-mismatch', 'bad-format']);
  await fails(rpc('asha', 'submit_registration', 'hackathon', null, 'Solo', '[]', null), /3 or 4/);
  await fails(rpc('asha', 'submit_registration', 'hackathon', null, 'Duo', JSON.stringify([{ id: b, name: 'BEN K' }]), null), /3 or 4/);
  await fails(rpc('asha', 'submit_registration', 'hackathon', null, 'Bad', JSON.stringify([{ id: b, name: 'NOT BEN' }, { id: c, name: 'CARA S' }]), null), /do not match/);
  await fails(rpc('asha', 'submit_registration', 'hackathon', null, 'X', JSON.stringify([{ id: b, name: 'BEN K' }]), null), /team name/);
  const reg = await rpc('asha', 'submit_registration', 'hackathon', null, 'Cyber Knights', JSON.stringify([{ id: b, name: 'BEN K' }, { id: c, name: 'CARA S' }]), null);
  assert.equal(reg.amount, 1767);   // price is worked out on the server: 3 x 589 (499 + 18% GST, rounded up)
  assert.equal((await as('ben', 'select * from public.registrations')).length, 1);   // a member can see the team
  assert.equal((await as('dev', 'select * from public.registrations')).length, 0);
  // ben is already in a team: neither he nor anyone adding him can double-book
  assert.deepEqual(await rpc('dev', 'check_members', 'hackathon', JSON.stringify([{ id: b, name: 'BEN K' }])), ['busy']);
  await fails(rpc('dev', 'submit_registration', 'hackathon', null, 'Other', JSON.stringify([{ id: b, name: 'BEN K' }, { id: await idOf('eli'), name: 'ELI M' }]), null), /already in a team/);
  await fails(rpc('ben', 'submit_registration', 'hackathon', null, 'Again', JSON.stringify([{ id: await idOf('dev'), name: 'DEV P' }, { id: await idOf('eli'), name: 'ELI M' }]), null), /already in a team/);
  // every member is booked into the hackathon
  const mine = await rpc('cara', 'my_pass');
  assert.deepEqual(mine.events.map((e) => e.event_id), ['hackathon']);
});

test('the hackathon is closed to KPR students, as leader or member; everyone holds one fest pass and one hackathon pass at most', async () => {
  const is = async (c) => (await db.query('select public.is_kpr($1) as k', [c])).rows[0].k;
  await db.exec('reset role');
  for (const c of ['KPR', 'KPR INSTITUTE OF ENGINEERING AND TECHNOLOGY', 'kpriet', 'K.P.R. Institute', 'K P R IET', 'KPR College of Arts', 'KPRIET, Coimbatore', 'kpr-iet']) {
    assert.equal(await is(c), true, c); assert.equal(isKpr(c), true, c);
  }
  for (const c of ['KPRIT COLLEGE OF ENGINEERING', 'PSG COLLEGE OF TECHNOLOGY', 'SKPR COLLEGE', '']) { assert.equal(await is(c), false, c); assert.equal(isKpr(c), false, c); }
  for (const [k, name, college] of [['kira', 'KIRA L', 'KPRIET'], ['omar', 'OMAR D', 'PSG TECH'], ['nila', 'NILA G', 'PSG TECH']]) {
    await db.exec('reset role');
    await addUser(k, `${k}@x.test`);
    await rpc(k, 'issue_optimus_id', name, '9876543210', college);
  }
  const team = async (...who) => JSON.stringify(await Promise.all(who.map(async ([k, name]) => ({ id: await idOf(k), name }))));
  await fails(rpc('kira', 'check_registration', 'hackathon', null, 'KPR Team', await team(['omar', 'OMAR D'], ['nila', 'NILA G']), null), /not allowed for KPR students/);
  const mixed = await team(['kira', 'KIRA L'], ['nila', 'NILA G']);
  assert.deepEqual(await rpc('omar', 'check_members', 'hackathon', mixed), ['kpr', 'ok']);
  await fails(rpc('omar', 'check_registration', 'hackathon', null, 'Mixed', mixed, null), /Member 2: KPR students cannot take part/);
  // a fest pass is fine for KPR students, once
  await rpc('kira', 'submit_registration', 'exclusive', null, null, null, null);
  await fails(rpc('kira', 'submit_registration', 'oneday', 0, null, null, ['paper', 'workshop-core', 'quiz-fun']), /already hold a fest pass/);
  await db.exec('reset role');
  await db.query('delete from public.registrations where leader_id = $1', [users.kira.id]);
  for (const k of ['kira', 'omar', 'nila']) await db.query('delete from auth.users where id = $1', [users[k].id]);
});

test('one-day pass: pick events on your day, one of each kind', async () => {
  await fails(rpc('dev', 'submit_registration', 'oneday', 0, null, null, []), /Pick the events/);
  await fails(rpc('dev', 'submit_registration', 'oneday', null, null, null, ['paper']), /Choose your day/);
  await fails(rpc('dev', 'submit_registration', 'oneday', 0, null, null, ['poster']), /chosen day/);
  await fails(rpc('dev', 'submit_registration', 'oneday', 0, null, null, ['paper', 'presentation-4']), /at most 1 presentation/);
  await fails(rpc('dev', 'submit_registration', 'oneday', 0, null, null, ['hackathon']), /not available/);
  await fails(rpc('dev', 'submit_registration', 'oneday', 0, null, JSON.stringify([{ id: 'x', name: 'y' }]), ['paper']), /Only the hackathon/);
  // one of every kind has to be chosen: the first kind left out is named
  await fails(rpc('dev', 'submit_registration', 'oneday', 0, null, null, ['workshop-core', 'quiz-fun']), /Choose at least one presentation/);
  await fails(rpc('dev', 'submit_registration', 'oneday', 0, null, null, ['paper']), /Choose at least one workshop/);
  await fails(rpc('dev', 'submit_registration', 'oneday', 0, null, null, ['paper', 'workshop-core']), /Choose at least one non-technical event/);
  const reg = await rpc('dev', 'submit_registration', 'oneday', 0, null, null, ['paper', 'workshop-core', 'quiz-fun']);
  assert.equal(reg.amount, 353);
  const mine = await rpc('dev', 'my_pass');
  assert.deepEqual(mine.events.map((e) => e.event_id).sort(), ['paper', 'quiz-fun', 'workshop-core']);
  await fails(rpc('dev', 'submit_registration', 'twoday', null, null, null, ['paper']), /already hold a fest pass/);
});

test('two-day pass: two of each kind; exclusive: everything but the hackathon', async () => {
  await fails(rpc('eli', 'submit_registration', 'twoday', null, null, null, ['paper', 'presentation-4', 'poster']), /at most 2 presentation/);
  // two-day: one of each kind per day (poster and presentation-4 are both on Feb 11; photography and quiz-fun too)
  await fails(rpc('eli', 'submit_registration', 'twoday', null, null, null, ['paper', 'presentation-4']), /one presentation event on each day/);
  await fails(rpc('eli', 'submit_registration', 'twoday', null, null, null, ['poster', 'photography', 'quiz-fun']), /one non-technical event on each day/);
  // both days have to be booked, for every kind
  await fails(rpc('eli', 'submit_registration', 'twoday', null, null, null, ['project', 'workshop-track-2', 'photography']), /Choose at least one presentation on Feb 11/);
  await fails(rpc('eli', 'submit_registration', 'twoday', null, null, null, ['paper', 'workshop-core', 'quiz-fun']), /Choose at least one presentation on Feb 12/);
  await fails(rpc('eli', 'submit_registration', 'twoday', null, null, null, ['paper', 'poster', 'workshop-core', 'quiz-fun', 'gaming']), /Choose at least one workshop on Feb 12/);
  await fails(rpc('eli', 'submit_registration', 'twoday', null, null, null, ['paper', 'poster', 'workshop-core', 'workshop-track-2', 'gaming']), /Choose at least one non-technical event on Feb 11/);
  const two = await rpc('eli', 'submit_registration', 'twoday', null, null, null, ['paper', 'poster', 'gaming', 'quiz-fun', 'workshop-core', 'workshop-track-2']);
  assert.equal(two.amount, 471);
  await addUser('fay', 'fay@x.test');
  await rpc('fay', 'issue_optimus_id', 'FAY T', '9876543210', 'KPR');
  const ex = await rpc('fay', 'submit_registration', 'exclusive', null, null, null, null);
  assert.equal(ex.amount, 589);
  assert.equal((await rpc('fay', 'my_pass')).events.length, 9);   // every event but the hackathon (2 workshops)
});

test('admin delete frees the places again', async () => {
  const reg = (await as('admin', `select id from public.registrations where pass = 'hackathon'`))[0].id;
  await fails(rpc('asha', 'admin_delete_registration', reg), /Not allowed/);
  await rpc('admin', 'admin_delete_registration', reg);
  assert.deepEqual(await rpc('dev', 'check_members', 'hackathon', JSON.stringify([{ id: await idOf('ben'), name: 'BEN K' }])), ['ok']);
  // put the team back for the scanning tests below
  await rpc('asha', 'submit_registration', 'hackathon', null, 'Cyber Knights', JSON.stringify([{ id: await idOf('ben'), name: 'BEN K' }, { id: await idOf('cara'), name: 'CARA S' }]), null);
});

test('QR tokens: one permanent code that reveals nothing, and the scan rules hold', async () => {
  const token = await rpc('dev', 'qr_token');
  const devId = await idOf('dev');
  // only a code: nothing about the person can be read from it
  assert.match(token, /^COSMOS27-[0-9A-F]{32}-[0-9A-F]{20}$/);
  for (const secret of [devId, devId.slice(6), 'DEV', 'KPR', users.dev.id.replace(/-/g, '')]) assert.ok(!token.includes(secret.toUpperCase()), secret);
  // the same QR every time, and a different one for everybody
  assert.equal(await rpc('dev', 'qr_token'), token);
  assert.notEqual(await rpc('ben', 'qr_token'), token);
  assert.equal((await rpc('gate', 'lookup_participant', token)).optimus_id, devId);

  // only staff can scan; coordinators only their own events
  await fails(rpc('rando', 'scan', token, 'entry', null, 0), /not on the staff list/);
  await fails(rpc('dev', 'scan', token, 'entry', null, 0), /not on the staff list/);
  await fails(rpc('quiz', 'scan', token, 'event', 'paper', 0), /not assigned/);

  // forged and expired codes are refused
  const [, code, sig] = token.split('-');
  const [, benCode] = (await rpc('ben', 'qr_token')).split('-');
  await fails(rpc('gate', 'scan', `COSMOS27-${code}-${'0'.repeat(20)}`, 'entry', null, 0), /not valid/);
  await fails(rpc('gate', 'scan', `COSMOS27-${benCode}-${sig}`, 'entry', null, 0), /not valid/);   // someone else's code
  await fails(rpc('gate', 'scan', `COSMOS27-${code}`, 'entry', null, 0), /Unreadable/);
  // the readable QRs issued earlier still scan, and still cannot be edited
  const body = `COSMOS'27 PASS\nID: ${devId}\nNAME: DEV P\nCOLLEGE: KPR\nPASS: ONE-DAY PASS (FEB 11)\nEVENTS: IPL Auction`;
  const readable = body + '\nSIG: ' + (await db.query(`select substr(encode(extensions.hmac($1::text, (select value from public.app_secrets where name = 'qr_key'), 'sha256'), 'hex'), 1, 20) as s`, [body])).rows[0].s;
  assert.equal((await rpc('gate', 'lookup_participant', readable.replace(/\n/g, '\r\n'))).optimus_id, devId);
  await fails(rpc('gate', 'scan', readable.replace(devId, 'COS27-1000'), 'entry', null, 0), /not valid/);
  // QRs in the older format still scan (a saved copy on a phone)
  const v1 = (await db.query(`select 'OPTIMUS27|' || $1 || '|0|IP|' ||
      substr(encode(extensions.hmac($1 || '|0|IP', (select value from public.app_secrets where name = 'qr_key'), 'sha256'), 'hex'), 1, 20) as t`,
    [devId])).rows[0].t;
  assert.equal((await rpc('gate', 'lookup_participant', v1)).optimus_id, devId);
  const parts = v1.split('|');
  await fails(rpc('gate', 'scan', `${parts[0]}|${parts[1]}|${parts[2]}|${parts[3]}|${'0'.repeat(20)}`, 'entry', null, 0), /not valid/);
  await fails(rpc('gate', 'scan', `${parts[0]}|COS27-1000|${parts[2]}|${parts[3]}|${parts[4]}`, 'entry', null, 0), /not valid/);
  // adding an event to the QR by hand breaks the signature
  await fails(rpc('gate', 'scan', `${parts[0]}|${parts[1]}|${parts[2]}|${parts[3]},GM|${parts[4]}`, 'entry', null, 0), /not valid/);
  const old = (await db.query(`select 'OPTIMUS27|' || $1 || '|' || (extract(epoch from now())::bigint - 5) || '||' ||
      substr(encode(extensions.hmac($1 || '|' || (extract(epoch from now())::bigint - 5) || '|', (select value from public.app_secrets where name = 'qr_key'), 'sha256'), 'hex'), 1, 20) as t`,
    [await idOf('dev')])).rows[0].t;
  await fails(rpc('gate', 'scan', old, 'entry', null, 0), /expired/);   // older QRs with a real expiry still expire
  // turning a permanent QR into some other expiry breaks the signature
  await fails(rpc('gate', 'scan', `${parts[0]}|${parts[1]}|9999999999|${parts[3]}|${parts[4]}`, 'entry', null, 0), /not valid/);

  // event scan before the gate: allowed, with a warning (require_gate is off)
  const first = await rpc('quiz', 'scan', token, 'event', 'quiz-fun', 0);
  assert.equal(first.status, 'marked');
  assert.deepEqual(first.warnings, ['no-gate-entry']);
  assert.equal((await rpc('quiz', 'scan', token, 'event', 'quiz-fun', 0)).status, 'already');

  // gate entry, twice
  assert.equal((await rpc('gate', 'scan', token, 'entry', null, 0)).status, 'marked');
  assert.equal((await rpc('gate', 'scan', token, 'entry', null, 0)).status, 'already');

  // an event the person never booked, and the wrong day
  assert.equal((await rpc('admin', 'scan', token, 'event', 'gaming', 0)).status, 'not-registered');
  const nr = await rpc('admin', 'scan', token, 'event', 'gaming', 0);
  assert.deepEqual(nr.registered.sort(), ['CyberMotion Workshop', 'IPL Auction', 'Paper Presentation']);
  assert.equal((await rpc('admin', 'scan', token, 'event', 'paper', 1)).status, 'wrong-day');
  assert.equal((await rpc('admin', 'scan', token, 'event', 'paper', 0)).status, 'marked');

  // manual fallback by Cosmos ID, flagged as manual
  const manual = await rpc('gate', 'scan', await idOf('asha'), 'entry', null, 0);
  assert.equal(manual.status, 'marked');
  assert.equal(manual.manual, true);

  // hackathon: scanned once, at the start, by its coordinator, for every member
  const bToken = await rpc('ben', 'qr_token');
  assert.equal((await rpc('hack', 'scan', bToken, 'event', 'hackathon', 0)).status, 'marked');
  assert.equal((await rpc('hack', 'scan', bToken, 'event', 'hackathon', 0)).status, 'already');
});

test('require_gate setting blocks event scans without gate entry', async () => {
  await db.exec(`update public.settings set value = 'true' where key = 'require_gate'`);
  const t = await rpc('asha', 'qr_token');
  // asha has gate entry (manual above) but is booked only into the hackathon (day 0)
  assert.equal((await rpc('hack', 'scan', t, 'event', 'hackathon', 0)).status, 'marked');
  const e = await rpc('eli', 'qr_token');
  assert.equal((await rpc('admin', 'scan', e, 'event', 'paper', 0)).status, 'no-gate-entry');
  await db.exec(`update public.settings set value = 'false' where key = 'require_gate'`);
});

test('attendance shows on My Pass, undo works, and certificates follow attendance', async () => {
  const mine = await rpc('dev', 'my_pass');
  const att = Object.fromEntries(mine.events.map((e) => [e.event_id, e.attended]));
  assert.deepEqual(att, { paper: true, 'quiz-fun': true, 'workshop-core': false });
  assert.deepEqual(mine.entry_days, [0]);

  const scanId = (await as('admin', `select id from public.attendance where kind = 'event' and event_id = 'paper'`))[0].id;
  await fails(rpc('dev', 'undo_scan', scanId), /not on the staff list/);
  await fails(rpc('quiz', 'undo_scan', scanId), /cannot undo/);
  await rpc('admin', 'undo_scan', scanId);
  assert.equal((await rpc('dev', 'my_pass')).events.find((e) => e.event_id === 'paper').attended, false);
  // ...and can be scanned again afterwards, leaving the voided row as a record
  const t = await rpc('dev', 'qr_token');
  assert.equal((await rpc('admin', 'scan', t, 'event', 'paper', 0)).status, 'marked');
  assert.equal((await as('admin', `select count(*)::int as c from public.attendance where event_id = 'paper'`))[0].c, 2);
});

test('attendance-portal access by Cosmos ID: admin adds and removes it, and it never opens the admin panel', async () => {
  const eli = await idOf('eli');
  const t = await rpc('dev', 'qr_token');
  await fails(rpc('eli', 'lookup_participant', t), /not on the staff list/);
  assert.deepEqual(await rpc('eli', 'my_access'), { admin: false, super: false, scanner: false, role: null, event_ids: [] });

  // only admins can manage it; bad and unknown IDs, admins and duplicates are refused
  await fails(rpc('asha', 'admin_grant_scanner', eli), /Not allowed/);
  await fails(rpc('gate', 'admin_list_scanners'), /Not allowed/);
  await fails(rpc('admin', 'admin_grant_scanner', 'nope'), /valid Cosmos ID/);
  await fails(rpc('admin', 'admin_grant_scanner', 'COS27-99999'), /No participant/);
  await rpc('admin', 'issue_optimus_id', 'SANTHOSH S', '9876543210', 'KPR');
  await fails(rpc('admin', 'admin_grant_scanner', await idOf('admin')), /belongs to an admin/);
  assert.equal((await rpc('admin', 'admin_grant_scanner', eli.toLowerCase())).name, 'ELI M');
  await fails(rpc('admin', 'admin_grant_scanner', eli), /already has/);
  const list = await rpc('admin', 'admin_list_scanners');
  assert.deepEqual(list.map((g) => [g.optimus_id, g.granted_by]), [[eli, 'srsanthosh7117@gmail.com']]);

  // the participant can now scan gate entry and any event, but sees no admin data
  assert.deepEqual(await rpc('eli', 'my_access'), { admin: false, super: false, scanner: true, role: 'scanner', event_ids: [] });
  assert.equal((await rpc('eli', 'lookup_participant', t)).name, 'DEV P');
  assert.equal((await rpc('eli', 'scan', t, 'event', 'workshop-core', 0)).status, 'marked');
  assert.equal((await rpc('eli', 'unmark_attendance', await idOf('dev'), 'event', 'workshop-core', 0)).status, 'unmarked');
  assert.equal((await as('eli', 'select * from public.profiles')).length, 1);   // only their own
  assert.equal((await as('eli', 'select * from public.attendance')).length, 0);
  await fails(rpc('eli', 'admin_list_scanners'), /Not allowed/);
  await fails(rpc('eli', 'admin_grant_scanner', await idOf('asha')), /Not allowed/);

  // even an admin e-mail that somehow had portal access is not treated as an admin
  await db.exec(`insert into public.staff values ('eli@x.test', 'admin', '{}') on conflict (email) do update set role = 'admin'`);
  assert.equal((await rpc('eli', 'my_access')).admin, false);
  await fails(rpc('eli', 'admin_list_scanners'), /Not allowed/);
  await db.exec(`delete from public.staff where email = 'eli@x.test'`);

  // removing it takes the portal away again
  await fails(rpc('asha', 'admin_revoke_scanner', eli), /Not allowed/);
  await rpc('admin', 'admin_revoke_scanner', eli);
  await fails(rpc('admin', 'admin_revoke_scanner', eli), /does not have/);
  await fails(rpc('eli', 'lookup_participant', t), /not on the staff list/);
  assert.deepEqual(await rpc('admin', 'admin_list_scanners'), []);
  await fails(as('eli', 'select * from public.scanner_access'), /permission denied/);
});

test('admins add and remove admins; portal access and admin never mix', async () => {
  const ben = await idOf('ben');
  await fails(rpc('ben', 'admin_list_admins'), /Not allowed/);
  await fails(rpc('ben', 'admin_add_admin', 'ben@x.test'), /Not allowed/);
  assert.deepEqual((await rpc('admin', 'admin_list_admins')).map((a) => [a.email, a.me]),
    [['work.sanjai26@gmail.com', false], ['srsanthosh7117@gmail.com', true]]);

  // by Cosmos ID: ben becomes an admin and can manage admins himself
  await fails(rpc('admin', 'admin_add_admin', 'hello'), /Cosmos ID .* or a Google e-mail/);
  await fails(rpc('admin', 'admin_add_admin', 'COS27-99999'), /No participant/);
  assert.equal((await rpc('admin', 'admin_add_admin', ben)).email, 'ben@x.test');
  await fails(rpc('admin', 'admin_add_admin', 'BEN@x.test'), /already an admin/);
  assert.equal((await rpc('ben', 'my_access')).admin, true);
  assert.equal((await as('ben', 'select * from public.profiles')).length > 1, true);   // sees everyone now
  assert.equal((await rpc('ben', 'admin_list_admins')).find((a) => a.email === 'ben@x.test').name, 'BEN K');

  // by e-mail, upgrading a gate volunteer; an admin cannot be given portal access, nor a portal user made admin
  await rpc('ben', 'admin_add_admin', 'gate@kpr.test');
  assert.equal((await as('admin', `select role from public.staff where email = 'gate@kpr.test'`))[0].role, 'admin');
  await fails(rpc('admin', 'admin_grant_scanner', ben), /belongs to an admin/);
  await rpc('admin', 'admin_grant_scanner', await idOf('cara'));
  await fails(rpc('admin', 'admin_add_admin', await idOf('cara')), /attendance-portal access/);
  await rpc('admin', 'admin_revoke_scanner', await idOf('cara'));

  // nobody removes themselves; removal is immediate
  await fails(rpc('ben', 'admin_remove_admin', 'ben@x.test'), /cannot remove yourself/);
  await fails(rpc('admin', 'admin_remove_admin', 'nobody@x.test'), /not an admin/);
  await rpc('ben', 'admin_remove_admin', 'gate@kpr.test');
  await rpc('admin', 'admin_remove_admin', 'BEN@x.test');
  assert.equal((await rpc('ben', 'my_access')).admin, false);
  await fails(rpc('ben', 'admin_list_admins'), /Not allowed/);
  await db.exec(`insert into public.staff values ('gate@kpr.test', 'gate', '{}')`);   // put the gate volunteer back
});

test('super admin: always an admin with every permission, and cannot be removed', async () => {
  await addUser('sanjai', 'work.sanjai26@gmail.com');
  const access = await rpc('sanjai', 'my_access');
  assert.deepEqual([access.admin, access.super, access.scanner, access.role], [true, true, false, 'admin']);
  assert.equal((await rpc('admin', 'my_access')).super, false);
  const list = await rpc('admin', 'admin_list_admins');
  assert.deepEqual([list[0].email, list[0].super], ['work.sanjai26@gmail.com', true]);   // listed first

  // nobody can remove the super admin, not even with a direct table delete
  await fails(rpc('admin', 'admin_remove_admin', 'work.sanjai26@gmail.com'), /super admin cannot be removed/);
  await fails(rpc('sanjai', 'admin_remove_admin', 'work.sanjai26@gmail.com'), /super admin cannot be removed/);
  await db.exec('reset role');
  await db.exec(`delete from public.staff where email = 'work.sanjai26@gmail.com'`);
  assert.equal((await rpc('sanjai', 'my_access')).admin, true);
  assert.equal((await as('sanjai', 'select * from public.profiles')).length > 1, true);
  await fails(as('sanjai', `update public.settings set value = 'x' where key = 'super_admin'`), /permission denied/);

  // every permission: manage admins and portal access, scan any event
  await rpc('sanjai', 'admin_add_admin', 'dev@x.test');
  await rpc('sanjai', 'admin_remove_admin', 'dev@x.test');
  await rpc('sanjai', 'issue_optimus_id', 'SANJAI S', '9876543210', 'KPR');
  await fails(rpc('admin', 'admin_grant_scanner', await idOf('sanjai')), /belongs to an admin/);
  const t = await rpc('dev', 'qr_token');
  assert.equal((await rpc('sanjai', 'lookup_participant', t)).name, 'DEV P');
  assert.equal((await rpc('sanjai', 'scan', t, 'event', 'gaming', 1)).status, 'not-registered');

  // running the schema again puts the super admin's row back, but not a removed ordinary admin
  const schema = readFileSync(new URL('../supabase/schema.sql', import.meta.url), 'utf8');
  await db.exec(schema);
  assert.equal((await as('sanjai', `select role from public.staff where email = 'work.sanjai26@gmail.com'`))[0].role, 'admin');
  await rpc('sanjai', 'admin_remove_admin', 'srsanthosh7117@gmail.com');
  await db.exec(schema);
  assert.deepEqual((await rpc('sanjai', 'admin_list_admins')).map((a) => a.email), ['work.sanjai26@gmail.com']);
  await rpc('sanjai', 'admin_add_admin', 'srsanthosh7117@gmail.com');
});

test('coordinator flow: look up the QR, then YES or NO', async () => {
  const token = await rpc('dev', 'qr_token');
  // lookup records nothing and shows the booked events with their status
  const before = (await as('admin', `select count(*)::int as c from public.attendance`))[0].c;
  const found = await rpc('quiz', 'lookup_participant', token);
  assert.equal((await as('admin', `select count(*)::int as c from public.attendance`))[0].c, before);
  assert.equal(found.name, 'DEV P');
  assert.equal(found.manual, false);
  assert.deepEqual(found.events.map((e) => [e.event_id, e.attended]).sort(), [['paper', true], ['quiz-fun', true], ['workshop-core', false]]);
  await fails(rpc('dev', 'lookup_participant', token), /not on the staff list/);
  await fails(rpc('gate', 'lookup_participant', 'garbage'), /Unreadable/);
  assert.equal((await rpc('gate', 'lookup_participant', await idOf('dev'))).manual, true);   // typed ID

  assert.deepEqual(found.passes, [{ pass: 'oneday', day: 0 }]);   // the pass type, for the result card

  // YES: the scanner sends the whole QR again, and its signature is checked again
  const yes = await rpc('admin', 'scan', token, 'event', 'workshop-core', 0);
  assert.equal(yes.status, 'marked');
  assert.equal(yes.manual, false);
  assert.deepEqual(yes.passes, [{ pass: 'oneday', day: 0 }]);
  assert.equal((await rpc('dev', 'my_pass')).events.find((e) => e.event_id === 'workshop-core').attended, true);

  // NO: takes it back; doing it twice is harmless; the wrong coordinator cannot
  await fails(rpc('quiz', 'unmark_attendance', found.optimus_id, 'event', 'workshop-core', 0), /not assigned/);
  await fails(rpc('dev', 'unmark_attendance', found.optimus_id, 'entry', null, 0), /not on the staff list/);
  assert.equal((await rpc('admin', 'unmark_attendance', found.optimus_id, 'event', 'workshop-core', 0)).status, 'unmarked');
  assert.equal((await rpc('admin', 'unmark_attendance', found.optimus_id, 'event', 'workshop-core', 0)).status, 'none');
  assert.equal((await rpc('dev', 'my_pass')).events.find((e) => e.event_id === 'workshop-core').attended, false);
  // other events of the same person are untouched
  assert.equal((await rpc('dev', 'my_pass')).events.find((e) => e.event_id === 'quiz-fun').attended, true);
});

test('a typed ID can never be recorded as a QR scan', async () => {
  const id = await idOf('dev');
  // even when the caller claims it came from a QR
  const r = await rpc('admin', 'scan', id, 'event', 'workshop-core', 0, false);
  assert.equal(r.status, 'marked');
  assert.equal(r.manual, true);
  assert.equal((await as('admin', `select manual from public.attendance where id = $1`, [r.attendance_id]))[0].manual, true);
  // sending the same scan again (a lost reply): no second row; the id comes back only to whoever marked it
  const again = await rpc('admin', 'scan', id, 'event', 'workshop-core', 0);
  assert.equal(again.status, 'already');
  assert.equal(again.attendance_id, r.attendance_id);
  await rpc('admin', 'undo_scan', r.attendance_id);
  const g = await rpc('quiz', 'scan', await rpc('dev', 'qr_token'), 'entry', null, 0);
  assert.equal(g.status, 'already');
  assert.equal(g.attendance_id, null);
});

test('only admins, coordinators of the event and the gate desk can record attendance', async () => {
  const token = await rpc('dev', 'qr_token');
  const count = async () => (await as('admin', `select count(*)::int as c from public.attendance`))[0].c;
  const before = await count();
  // someone with no sign-in, another participant, and the participant themself
  for (const who of [null, 'ben', 'dev']) {
    const no = who ? /not on the staff list/ : /permission denied/;
    await fails(rpc(who, 'lookup_participant', token), no);
    await fails(rpc(who, 'scan', token, 'entry', null, 1), no);
    await fails(rpc(who, 'scan', token, 'event', 'workshop-core', 0), no);
    await fails(rpc(who, 'unmark_attendance', await idOf('dev'), 'entry', null, 0), no);
    // nor by writing to the table directly, or by making themself staff
    await fails(as(who, `insert into public.attendance (user_id, kind, day, scanned_by) values ($1, 'entry', 1, 'x')`, [users.dev.id]), /permission denied/);
    await fails(as(who, `insert into public.staff (email, role) values ('ben@x.test', 'admin')`), /permission denied|row-level security/);
  }
  // a coordinator only at their own event; the gate desk at no event
  await fails(rpc('quiz', 'scan', token, 'event', 'workshop-core', 0), /not assigned/);
  await fails(rpc('gate', 'scan', token, 'event', 'workshop-core', 0), /not assigned/);
  assert.equal(await count(), before);
  // the event's coordinator and an admin can (dev is already marked at the auction)
  assert.equal((await rpc('quiz', 'scan', token, 'event', 'quiz-fun', 0)).status, 'already');
  const r = await rpc('admin', 'scan', token, 'event', 'workshop-core', 0);
  assert.equal(r.status, 'marked');
  await rpc('admin', 'undo_scan', r.attendance_id);
});

test('certificates: ID and name must match, feedback comes first, and only attended events count', async () => {
  const claim = (id, name, who = name.split(' ')[0].toLowerCase()) => rpc(who, 'claim_certificates', id, name);
  const feedback = (id, name, who = name.split(' ')[0].toLowerCase(), best = 'poster') => rpc(who, 'submit_feedback', id, name, 5, best, 'The workshops', 'More food stalls', 'yes');
  const ids = (r) => r.events.map((e) => e.event_id).sort();

  // closed until Feb 13, 2027 (India time) for participants; admins can try it early
  assert.equal((await db.query(`select value from public.settings where key = 'certificates_open_at'`)).rows[0].value, '2027-02-13 00:00:00+05:30');
  await fails(claim(await idOf('dev'), 'DEV P'), /open after the fest, on Feb 13/);
  await fails(claim(await idOf('dev'), 'DEV P', 'dev'), /open after the fest, on Feb 13/);
  await fails(feedback(await idOf('dev'), 'DEV P'), /open after the fest, on Feb 13/);
  assert.equal((await claim(await idOf('admin'), (await rpc('admin', 'issue_optimus_id', 'x', '', '')).name, 'admin')).passes.length, 0);
  // the rest of this test runs as if it were after the fest
  await db.exec(`update public.settings set value = '2020-01-01 00:00:00+05:30' where key = 'certificates_open_at'`);

  // only for the signed-in account, with its own ID and name
  await fails(claim('nope', 'DEV P'), /valid Cosmos ID/);
  await fails(claim(await idOf('dev'), 'dev p'), /CAPITAL/);
  await fails(claim(await idOf('dev'), 'BEN K'), /not the Cosmos ID and name of the account/);
  await fails(claim('COS27-0999', 'DEV P'), /not the Cosmos ID and name of the account/);
  await fails(feedback(await idOf('dev'), 'BEN K'), /not the Cosmos ID and name of the account/);

  // details verified, but no certificates until the feedback form is sent
  const before = await claim(await idOf('dev'), '  dev p '.toUpperCase(), 'dev');
  assert.equal(before.name, 'DEV P');
  assert.deepEqual(before.passes, ['oneday']);
  assert.equal(before.feedback_done, false);
  assert.deepEqual(before.events, []);

  assert.equal(before.attended, 2);
  const missed = (r) => r.missed.map((e) => e.event_id).sort();
  const attend = async (who, ev, day) => (await rpc('admin', 'scan', await rpc(who, 'qr_token'), 'event', ev, day)).attendance_id;

  // one-day pass: the chosen events they were scanned at; the undone workshop scan does not count
  const dev = await feedback(await idOf('dev'), 'DEV P', 'dev', 'quiz-fun');
  assert.equal(dev.feedback_done, true);
  assert.deepEqual(ids(dev), ['paper', 'quiz-fun']);
  assert.deepEqual(missed(dev), ['workshop-core']);
  // marked present later: the certificate appears
  await attend('dev', 'workshop-core', 0);
  assert.deepEqual(ids(await claim(await idOf('dev'), 'DEV P')), ['paper', 'quiz-fun', 'workshop-core']);

  // two-day pass, never scanned: booked events alone give no certificate
  assert.equal((await claim(await idOf('eli'), 'ELI M')).attended, 0);
  const eli = await feedback(await idOf('eli'), 'ELI M', 'eli');
  assert.deepEqual(eli.passes, ['twoday']);
  assert.deepEqual(ids(eli), []);
  assert.deepEqual(missed(eli), ['gaming', 'paper', 'poster', 'quiz-fun', 'workshop-core', 'workshop-track-2']);

  // exclusive pass: only what was attended, and undoing the scan takes it away again
  const fayScan = await attend('fay', 'poster', 1);
  const fay = await feedback(await idOf('fay'), 'FAY T');
  assert.deepEqual(fay.passes, ['exclusive']);
  assert.deepEqual(ids(fay), ['poster']);
  assert.equal(fay.missed.length, 8);
  await rpc('admin', 'undo_scan', fayScan);
  assert.deepEqual(ids(await claim(await idOf('fay'), 'FAY T')), []);

  // hackathon pass: the hackathon only, for the leader and for team members
  assert.deepEqual(ids(await feedback(await idOf('asha'), 'ASHA R')), ['hackathon']);
  assert.deepEqual(ids(await feedback(await idOf('ben'), 'BEN K')), ['hackathon']);

  // hackathon pass and a fest pass together: the attended ones of both sets
  await rpc('ben', 'submit_registration', 'oneday', 1, null, null, ['poster', 'gaming', 'workshop-track-2']);
  await attend('ben', 'gaming', 1);
  const ben = await claim(await idOf('ben'), 'BEN K');
  assert.deepEqual(ben.passes, ['hackathon', 'oneday']);
  assert.deepEqual(ids(ben), ['gaming', 'hackathon']);
  assert.deepEqual(missed(ben).sort(), ['poster', 'workshop-track-2']);

  // no pass yet: no events, and no feedback form
  await rpc('rando', 'issue_optimus_id', 'RANDO Q', '9876543210', 'KPR');
  const rando = await claim(await idOf('rando'), 'RANDO Q');
  assert.deepEqual(rando.passes, []);
  assert.deepEqual(rando.events, []);
  await fails(feedback(await idOf('rando'), 'RANDO Q'), /no registered pass/);
});

test('feedback: answers are checked, kept once, and only admins can read them', async () => {
  const id = await idOf('eli');
  await fails(rpc('eli', 'submit_feedback', id, 'ELI M', 0, 'poster', 'a', 'b', 'yes'), /1 to 5 stars/);
  await fails(rpc('eli', 'submit_feedback', id, 'ELI M', 4, 'poster', 'a', 'b', 'perhaps'), /recommend/);
  await fails(rpc('eli', 'submit_feedback', id, 'ELI M', 4, 'poster', 'a', 'b', null), /recommend/);
  // every question is required (blank or only spaces does not count)
  await fails(rpc('eli', 'submit_feedback', id, 'ELI M', 4, '', 'a', 'b', 'yes'), /favourite event/);
  await fails(rpc('eli', 'submit_feedback', id, 'ELI M', 4, null, 'a', 'b', 'yes'), /favourite event/);
  await fails(rpc('eli', 'submit_feedback', id, 'ELI M', 4, 'poster', '   ', 'b', 'yes'), /liked most/);
  await fails(rpc('eli', 'submit_feedback', id, 'ELI M', 4, 'poster', 'a', '', 'yes'), /do better/);
  await fails(rpc('eli', 'submit_feedback', id, 'ELI M', 4, 'poster', 'x'.repeat(1001), 'b', 'yes'), /under 1000/);
  // the favourite event must be a real event
  await fails(rpc('dev', 'submit_feedback', await idOf('dev'), 'DEV P', 4, 'nope', 'a', 'b', 'yes'), /favourite event/);
  // a second answer does not replace the first
  await rpc('eli', 'submit_feedback', id, 'ELI M', 1, 'gaming', 'changed', 'changed', 'no');

  await fails(rpc('asha', 'admin_list_feedback'), /Not allowed/);
  await fails(rpc(null, 'admin_list_feedback'), /permission denied/);
  await fails(as(null, 'select * from public.feedback'), /permission denied/);
  await fails(as('eli', 'select * from public.feedback'), /permission denied/);
  const rows = await rpc('admin', 'admin_list_feedback');
  const eli = rows.find((r) => r.optimus_id === id);
  assert.equal(eli.name, 'ELI M');
  assert.equal(eli.rating, 5);
  assert.equal(eli.liked, 'The workshops');
  assert.equal(eli.recommend, 'yes');
  assert.deepEqual(eli.passes, ['twoday']);
  assert.equal(eli.events.length, 6);
  assert.equal(rows.find((r) => r.name === 'DEV P').best_event, 'quiz-fun');
});

test('certificate templates: one per event, anyone can read them, only admins can change them', async () => {
  assert.equal(await rpc(null, 'certificate_template', 'poster'), null);
  const img = 'data:image/png;base64,iVBORw0KGgo=';
  const layout = { name: { show: true, x: 50, y: 48, size: 6, color: '#111111' } };
  await fails(rpc('asha', 'admin_save_certificate_template', 'poster', img, layout), /Not allowed/);
  await fails(rpc(null, 'admin_save_certificate_template', 'poster', img, layout), /permission denied/);
  await fails(rpc('admin', 'admin_save_certificate_template', 'nope', img, layout), /Unknown event/);
  await fails(rpc('admin', 'admin_save_certificate_template', 'poster', 'http://evil.test/x.png', layout), /PNG, JPG or WebP/);
  await fails(rpc('admin', 'admin_save_certificate_template', 'poster', 'data:image/png;base64,' + 'A'.repeat(6000000), layout), /too large/);
  await rpc('admin', 'admin_save_certificate_template', 'poster', img, layout);
  await rpc('admin', 'admin_save_certificate_template', 'gaming', img, layout);
  const t = await rpc(null, 'certificate_template', 'poster');
  assert.equal(t.image, img);
  assert.deepEqual(t.layout, layout);
  assert.equal(await rpc(null, 'certificate_template', 'paper'), null);
  await fails(rpc(null, 'admin_certificate_templates'), /permission denied/);
  assert.deepEqual((await rpc('admin', 'admin_certificate_templates')).map((r) => r.event_id), ['gaming', 'poster']);
  await fails(as(null, 'select * from public.certificate_templates'), /permission denied/);
  await fails(rpc('asha', 'admin_delete_certificate_template', 'poster'), /Not allowed/);
  await rpc('admin', 'admin_delete_certificate_template', 'poster');
  assert.equal(await rpc(null, 'certificate_template', 'poster'), null);
  assert.ok(await rpc(null, 'certificate_template', 'gaming'));
});

test('running the schema again moves an old single template onto every event', async () => {
  await db.exec(`create table public.certificate_template (id int primary key, image text not null, layout jsonb not null, updated_by text, updated_at timestamptz not null default now());
                 insert into public.certificate_template values (1, 'data:image/png;base64,OLD', '{}', 'a@b', now())`);
  await db.exec(readFileSync(new URL('../supabase/schema.sql', import.meta.url), 'utf8'));
  assert.equal((await rpc(null, 'certificate_template', 'paper')).image, 'data:image/png;base64,OLD');
  assert.equal((await rpc(null, 'certificate_template', 'gaming')).image, 'data:image/png;base64,iVBORw0KGgo=');   // kept
  assert.equal((await db.query(`select to_regclass('public.certificate_template') as t`)).rows[0].t, null);
});

test('10 events: one workshop per day, and a dropped event is cleaned out when the schema runs again', async () => {
  const rows = (await db.query(`select id, title, kind, day from public.events order by id`)).rows;
  assert.equal(rows.length, 10);
  assert.deepEqual(rows.filter((r) => r.kind === 'workshop').map((r) => [r.id, r.day]), [['workshop-core', 0], ['workshop-track-2', 1]]);
  assert.equal(rows.find((r) => r.id === 'photography').title, 'Photography');
  // an old database that still has Workshop Track 3, with a booking and a coordinator on it
  await db.exec(`insert into public.events (id, title, kind, day, code) values ('workshop-track-3', 'Workshop - Track 3', 'workshop', 0, 'W3');
                 insert into public.bookings select registration_id, user_id, 'workshop-track-3' from public.bookings where event_id = 'poster' limit 1;
                 update public.staff set event_ids = '{quiz-fun,workshop-track-3}' where email = 'quiz@kpr.test'`);
  await db.exec(readFileSync(new URL('../supabase/schema.sql', import.meta.url), 'utf8'));
  assert.equal((await db.query(`select count(*)::int n from public.events where id = 'workshop-track-3'`)).rows[0].n, 0);
  assert.equal((await db.query(`select count(*)::int n from public.bookings where event_id = 'workshop-track-3'`)).rows[0].n, 0);
  assert.deepEqual((await db.query(`select event_ids from public.staff where email = 'quiz@kpr.test'`)).rows[0].event_ids, ['quiz-fun']);
});

test('overall coordinators: only the super admin can save them; other admins still edit the rest of the site', async () => {
  const row = (id) => `insert into public.event_overrides (id, data) values ('${id}', '{"x":1}') on conflict (id) do update set data = excluded.data`;
  if (!users.sanjai) await addUser('sanjai', 'work.sanjai26@gmail.com');   // the super admin
  await fails(as('admin', row('site:coordinators')), /row-level security/);
  await as('admin', row('site:social'));                                  // other site content: any admin
  await as('sanjai', row('site:coordinators'));
  await as('admin', `delete from public.event_overrides where id = 'site:coordinators'`);   // silently nothing for an admin
  assert.equal((await db.query(`select count(*)::int n from public.event_overrides where id = 'site:coordinators'`)).rows[0].n, 1);
  await as('sanjai', `delete from public.event_overrides where id = 'site:coordinators'`);
  assert.equal((await db.query(`select count(*)::int n from public.event_overrides where id = 'site:coordinators'`)).rows[0].n, 0);
  // everyone can still read them (the site shows them)
  await as('sanjai', row('site:coordinators'));
  assert.equal((await as(null, `select id from public.event_overrides where id = 'site:coordinators'`)).length, 1);
});

test('gallery: everyone can see it, only admins change it; the grid never carries the large images', async () => {
  const thumb = 'data:image/webp;base64,THUMB', image = 'data:image/webp;base64,' + 'I'.repeat(2000);
  assert.deepEqual(await rpc(null, 'gallery_list'), []);
  await fails(rpc('asha', 'admin_gallery_add', thumb, image, 'x', 'y'), /Not allowed/);
  await fails(rpc(null, 'admin_gallery_add', thumb, image, 'x', 'y'), /permission denied/);
  await fails(rpc('admin', 'admin_gallery_add', 'http://evil.test/x.png', image, '', ''), /JPG, PNG or WebP/);
  await fails(rpc('admin', 'admin_gallery_add', thumb, 'data:image/webp;base64,' + 'A'.repeat(2500001), '', ''), /too large/);
  const a = (await rpc('admin', 'admin_gallery_add', thumb, image, '  Hackathon night  ', 'Hackathon')).id;
  const b = (await rpc('admin', 'admin_gallery_add', thumb, image, 'Workshop', '')).id;
  let list = await rpc(null, 'gallery_list');
  assert.deepEqual(list.map((p) => p.id), [a, b]);
  assert.equal(list[0].caption, 'Hackathon night');
  assert.equal(list[0].tag, 'Hackathon');
  assert.ok(!('image' in list[0]));                          // previews only
  assert.equal(await rpc(null, 'gallery_photo', a), image);   // the large one on demand
  await fails(as(null, 'select * from public.gallery_photos'), /permission denied/);
  // edit, reorder, delete: admins only
  await fails(rpc('asha', 'admin_gallery_update', a, 'z', ''), /Not allowed/);
  await rpc('admin', 'admin_gallery_update', a, 'Opening night', 'Hackathon');
  await fails(rpc('asha', 'admin_gallery_reorder', [b, a]), /Not allowed/);
  await rpc('admin', 'admin_gallery_reorder', [b, a]);
  list = await rpc(null, 'gallery_list');
  assert.deepEqual(list.map((p) => p.id), [b, a]);
  assert.equal(list[1].caption, 'Opening night');
  await fails(rpc('asha', 'admin_gallery_delete', a), /Not allowed/);
  await rpc('admin', 'admin_gallery_delete', a);
  await rpc('admin', 'admin_gallery_delete', b);
  assert.deepEqual(await rpc(null, 'gallery_list'), []);      // empty again: the site hides the section
});

test('accommodation survey: ID and name checked, one answer per person that can change, admins see it', async () => {
  const id = await idOf('cara');
  const send = (need, nights, room, name = 'CARA S') => rpc('cara', 'submit_stay_survey', id, name, need, nights, room);
  assert.equal((await rpc('cara', 'stay_answer', id, 'CARA S')).answer, null);
  await fails(send(true, ['feb5'], 'women', 'CARA X'), /not the Cosmos ID and name of the account/);
  await fails(send(null, [], null), /need accommodation/);
  await fails(send(true, ['feb5'], 'mixed'), /men's or women's/);
  // rooms are for the night of Feb 11 only, whatever nights are sent
  let r = await send(true, ['feb4', 'feb6'], 'women');
  assert.deepEqual(r.answer.nights, ['feb5']);
  assert.equal(r.answer.room, 'women');
  // works before the fest (no certificate date gate) and the answer can be changed
  r = await send(false, ['feb5'], 'women');
  assert.equal(r.answer.need, false);
  assert.deepEqual(r.answer.nights, []);
  assert.equal(r.answer.room, null);
  await send(true, [], 'women');
  await fails(as(null, 'select * from public.stay_survey'), /permission denied/);
  await fails(rpc('asha', 'admin_list_stay'), /Not allowed/);
  const list = await rpc('admin', 'admin_list_stay');
  assert.equal(list.length, 1);
  assert.equal(list[0].optimus_id, id);
  assert.deepEqual(list[0].nights, ['feb5']);
});

test('viewing time: real time only, guests join their account, staff are never counted, only admins see it', async () => {
  await db.exec('reset role');
  await addUser('vera', 'vera@x.test');
  const [g1, g2, g3] = [1, 2, 3].map((i) => `10000000-0000-4000-8000-00000000000${i}`);
  const later = async (s) => { await db.exec('reset role'); await db.exec(`update public.view_time set last_at = last_at - interval '${s} seconds'`); };
  const seen = () => rpc('admin', 'admin_view_time');
  const start = await seen();
  assert.equal(await rpc(null, 'add_view_time', g1, 60), true);
  await rpc(null, 'add_view_time', g1, 600);   // right after: at most the moment that passed
  let v = await seen();
  assert.ok(v.guests.seconds - start.guests.seconds <= 63);
  assert.equal(v.guests.visitors, start.guests.visitors + 1);
  await later(60);
  await rpc('vera', 'add_view_time', g1, 60);   // signs in: the earlier minute comes along, and the visitor is counted once
  v = await seen();
  const vera = v.people.find((p) => p.email === 'vera@x.test');
  assert.ok(vera.seconds >= 120 && vera.seconds <= 123, String(vera.seconds));
  assert.equal(vera.today, vera.seconds);
  assert.equal(v.guests.visitors, start.guests.visitors);
  assert.equal(v.visitors, start.visitors + 1);
  assert.equal(v.days[0].seconds, v.seconds);
  // staff: nothing is counted, and what that browser counted before they signed in goes
  for (const who of ['admin', 'gate']) {
    await rpc(null, 'add_view_time', g2, 60);
    assert.equal(await rpc(who, 'add_view_time', g2, 60), false);
  }
  assert.equal((await seen()).seconds, v.seconds);
  await rpc(null, 'add_view_time', g3, -5);
  await rpc(null, 'add_view_time', null, 50);
  assert.equal((await seen()).seconds, v.seconds);
  // made staff later: their time drops out
  await db.exec('reset role');
  await db.exec(`insert into public.staff values ('vera@x.test', 'coordinator', '{}')`);
  assert.equal((await seen()).people.some((p) => p.email === 'vera@x.test'), false);
  await db.exec(`delete from public.staff where email = 'vera@x.test'`);
  for (const who of ['vera', null]) await assert.rejects(rpc(who, 'admin_view_time'), /Not allowed|permission denied/);
  await fails(as('vera', 'select * from public.view_time'), /permission denied/);
  await fails(as(null, 'select * from public.view_time'), /permission denied/);
});

test('only Google accounts have rights, and the staff list cannot be edited directly', async () => {
  await db.exec('reset role');
  await addUser('fake', 'work.sanjai26@gmail.com');   // the super admin's address, on an account made with e-mail and password
  for (const app of [{ provider: 'email', providers: ['email'] }, {}]) {
    users.fake.app = app;
    assert.equal(await rpc('fake', 'is_admin'), false);
    await fails(rpc('fake', 'admin_list_payments'), /Not allowed/);
    await fails(rpc('fake', 'issue_optimus_id', 'FAKE F', '9876543210', 'PSG TECH'), /sign in with Google/);
    assert.equal((await as('fake', 'select * from public.staff')).length, 0);
  }
  users.fake.app = { provider: 'email', providers: ['email', 'google'] };   // linked to the real Google account
  assert.equal(await rpc('fake', 'is_admin'), true);
  for (const sql of [`insert into public.staff values ('x@x.test', 'admin', '{}')`, `update public.staff set role = 'gate'`, 'delete from public.staff']) {
    await fails(as('admin', sql), /permission denied/);
  }
});

test('certificates, feedback and food: only ever your own account, whatever ID and name are sent', async () => {
  const dev = await idOf('dev'), list = async () => JSON.stringify(await rpc('admin', 'admin_list_food')) + JSON.stringify(await rpc('admin', 'admin_list_feedback'));
  const was = await list();
  const tries = [['claim_certificates'], ['submit_feedback', 1, 'paper', 'x', 'x', 'no'], ['food_answer'], ['submit_food_survey', true], ['stay_answer'], ['submit_stay_survey', true, ['feb11'], '']];
  for (const [fn, ...rest] of tries) {
    await fails(rpc(null, fn, dev, 'DEV P', ...rest), /permission denied/);   // not signed in
    for (const who of ['ben', 'admin', 'quiz']) await assert.rejects(rpc(who, fn, dev, 'DEV P', ...rest), /not the Cosmos ID and name of the account|open after the fest/, `${who} ${fn}`);
    await assert.rejects(rpc('dev', fn, dev, 'BEN K', ...rest), /not the Cosmos ID and name of the account|open after the fest/);
  }
  assert.equal(await list(), was);
});

test('food survey: ID and name checked, one answer per person that can change, admins see it', async () => {
  const id = await idOf('ben');
  assert.equal((await rpc('ben', 'food_answer', id, 'BEN K')).answer, null);
  await fails(rpc('ben', 'submit_food_survey', id, 'BEN X', true), /not the Cosmos ID and name of the account/);
  await fails(rpc('ben', 'submit_food_survey', id, 'BEN K', null), /food token/);
  assert.equal((await rpc('ben', 'submit_food_survey', id, 'BEN K', true)).answer.need, true);
  assert.equal((await rpc('ben', 'submit_food_survey', id, 'BEN K', false)).answer.need, false);
  await rpc('ben', 'submit_food_survey', id, 'BEN K', true);
  await fails(as(null, 'select * from public.food_survey'), /permission denied/);
  await fails(rpc('asha', 'admin_list_food'), /Not allowed/);
  const list = await rpc('admin', 'admin_list_food');
  assert.equal(list.length, 1);
  assert.equal(list[0].need, true);
  assert.ok(list[0].passes.includes('hackathon'));   // ben is on a hackathon team
});

test('site switches: anyone reads them, only admins flip them; closed registrations are refused', async () => {
  assert.deepEqual(await rpc(null, 'site_status'), { payments: true, maintenance: false, hackathon_open: true, events_open: true, registrations_open: true });
  await fails(rpc(null, 'admin_set_site_flag', 'maintenance', true), /permission denied/);
  await fails(rpc('asha', 'admin_set_site_flag', 'maintenance', true), /Not allowed/);
  await fails(rpc('admin', 'admin_set_site_flag', 'something_else', true), /Unknown setting/);
  assert.equal((await rpc('admin', 'admin_set_site_flag', 'maintenance', true)).maintenance, true);
  assert.equal((await rpc(null, 'site_status')).maintenance, true);
  assert.equal((await rpc('admin', 'admin_set_site_flag', 'maintenance', false)).maintenance, false);
  // closing registrations: participants are refused, the switch reopens them
  assert.equal((await rpc('admin', 'admin_set_site_flag', 'registrations_closed', true)).registrations_open, false);
  await fails(rpc('cara', 'submit_registration', 'oneday', 0, null, null, ['paper']), /Event registrations are closed/);
  assert.equal((await rpc('admin', 'admin_set_site_flag', 'registrations_closed', false)).registrations_open, true);
});

test('the hackathon and the other events close separately; the old single switch still counts for both', async () => {
  const late = async () => { await db.exec('reset role'); await db.exec(`update public.settings set value = (now() - interval '16 minutes')::text where key like '%_closed_at'`); };
  const open = async () => { const s = await rpc(null, 'site_status'); return [s.hackathon_open, s.events_open, s.registrations_open]; };
  const event = () => rpc('cara', 'check_registration', 'oneday', 0, null, null, ['paper']);
  const hack = () => rpc('cara', 'check_registration', 'hackathon', null, 'T', '[]', null);   // open: refused only because she is in a team already
  await rpc('admin', 'admin_set_site_flag', 'hackathon_closed', true);
  await late();   // past the time for bookings already started
  assert.deepEqual(await open(), [false, true, true]);
  await fails(hack(), /Hackathon registrations are closed/);
  await event().catch((e) => assert.doesNotMatch(e.message, /closed/));
  await rpc('admin', 'admin_set_site_flag', 'hackathon_closed', false);
  await rpc('admin', 'admin_set_site_flag', 'events_closed', true);
  await late();   // past the time for bookings already started
  assert.deepEqual(await open(), [true, false, true]);
  await fails(event(), /Event registrations are closed/);
  await fails(hack(), /already in a team/);
  await rpc('admin', 'admin_set_site_flag', 'events_closed', false);
  // closed with the earlier switch, before the schema was run again: reopening one leaves the other closed
  await db.exec('reset role');
  await db.exec(`insert into public.settings (key, value) values ('registrations_closed', 'on') on conflict (key) do update set value = 'on'`);
  assert.deepEqual(await open(), [false, false, false]);
  await rpc('admin', 'admin_set_site_flag', 'events_closed', false);
  assert.deepEqual(await open(), [false, true, true]);
  await rpc('admin', 'admin_set_site_flag', 'hackathon_closed', false);
  assert.deepEqual(await open(), [true, true, true]);
});

test('a booking started before registrations close can be finished: 15 minutes for the form, 30 for the payment', async () => {
  await db.exec('reset role');
  await addUser('lena', 'lena@x.test');
  await rpc('lena', 'issue_optimus_id', 'LENA P', '9876543210', 'KPR');
  const pay = () => rpc('lena', 'submit_paid_registration', 'oneday', 0, null, null, null, '998877665544', 'LENA P', 'data:image/png;base64,AAAA');
  await rpc('admin', 'admin_set_site_flag', 'events_closed', true);
  const check = () => rpc('lena', 'check_registration', 'oneday', 0, null, null, null);
  await assert.rejects(check(), (e) => !/closed/.test(e.message));   // the form can still go on to the payment
  await assert.rejects(pay(), (e) => !/closed/.test(e.message));   // past the switch: refused only for the events it lacks
  await db.exec('reset role');
  await db.exec(`update public.settings set value = (now() - interval '16 minutes')::text where key = 'events_closed_at'`);
  await fails(check(), /Event registrations are closed/);   // too late to go on to the payment
  await assert.rejects(pay(), (e) => !/closed/.test(e.message));   // but not to send one already made
  await db.exec(`update public.settings set value = (now() - interval '31 minutes')::text where key = 'events_closed_at'`);
  await fails(pay(), /Event registrations are closed/);
  await rpc('admin', 'admin_set_site_flag', 'events_closed', false);
});

test('accounts with an old OPT27 ID get a new Cosmos ID when the schema runs again; nobody else changes', async () => {
  const cara = await idOf('cara'), benRegs = await as('admin', 'select registration_id from public.registration_members where user_id = $1', [users.ben.id]);
  await db.query("update public.profiles set optimus_id = 'OPT27-00003' where user_id = $1", [users.ben.id]);
  await db.query("update public.profiles set optimus_id = 'OPT27-00007' where user_id = $1", [users.dev.id]);
  await db.query(`insert into public.feedback (user_id, optimus_id, name, rating, recommend) values ($1, 'OPT27-00003', 'BEN K', 5, 'yes')
    on conflict (user_id) do update set optimus_id = excluded.optimus_id`, [users.ben.id]);
  const sql = readFileSync(new URL('../supabase/schema.sql', import.meta.url), 'utf8');
  await db.exec(sql);
  const ben = await idOf('ben'), dev = await idOf('dev');
  assert.match(ben, /^COS27-[1-9][0-9]{3}$/);
  assert.match(dev, /^COS27-[1-9][0-9]{3}$/);
  assert.notEqual(ben, dev);
  assert.equal(await idOf('cara'), cara);
  assert.equal((await db.query('select optimus_id from public.feedback where user_id = $1', [users.ben.id])).rows[0].optimus_id, ben);
  assert.deepEqual(await as('admin', 'select registration_id from public.registration_members where user_id = $1', [users.ben.id]), benRegs);
  assert.equal((await rpc('ben', 'issue_optimus_id', 'BEN K', '9876543210', 'KPR')).optimus_id, ben);
  await db.exec(sql);
  assert.equal(await idOf('ben'), ben);   // a second run changes nothing
});

test('payments: checked before paying, one use per UPI reference number, reviewed by admins, rejected passes refused', async () => {
  await db.exec('reset role');
  await db.exec(`delete from public.settings where key in ('registrations_closed', 'require_gate')`);
  for (const [k, name] of [['pia', 'PIA R'], ['raj', 'RAJ T']]) {
    await addUser(k, `${k}@x.test`);
    await rpc(k, 'issue_optimus_id', name, '9876543210', 'KPR');
  }
  const day0 = ['paper', 'workshop-core', 'quiz-fun'], shot = 'data:image/webp;base64,UklGRg==';
  const pay = (who, utr, payer = 'R KUMAR', s = shot, ev = day0) => rpc(who, 'submit_paid_registration', 'oneday', 0, null, null, ev, utr, payer, s);
  const count = async () => (await as('admin', 'select count(*)::int as n from public.registrations'))[0].n;
  const n0 = await count();
  assert.equal((await rpc('admin', 'site_status')).payments, true);

  // the check says what it costs, refuses what the booking would refuse, and saves nothing
  assert.deepEqual(await rpc('pia', 'check_registration', 'oneday', 0, null, null, day0), { amount: 353 });
  await fails(rpc('pia', 'check_registration', 'oneday', 0, null, null, ['paper']), /Choose at least one workshop/);
  assert.equal(await count(), n0);

  await fails(pay('pia', '12345'), /12-digit/);
  await fails(pay('pia', '123456789012', ' '), /name on the account/);
  await fails(pay('pia', '123456789012', 'R KUMAR', 'https://x.test/a.png'), /screenshot/);
  await fails(pay('pia', '123456789012', 'R KUMAR', 'data:image/webp;base64,' + 'A'.repeat(400001)), /too large/);
  assert.equal(await count(), n0);
  const reg = await pay('pia', '1234 5678 9012');
  assert.equal(reg.amount, 353);
  await fails(pay('raj', '123456789012'), /already been used/);
  assert.equal(await count(), n0 + 1);   // raj's booking was not kept either

  // only admins see and decide
  await fails(as('pia', 'select * from public.payments'), /permission denied/);
  for (const [f, ...a] of [['admin_list_payments'], ['admin_payment_shot', reg.id], ['admin_review_payment', reg.id, 'verified', null]]) await fails(rpc('pia', f, ...a), /Not allowed/);
  await fails(as(null, `select public.check_registration('oneday', 0, null, null, '{}')`), /permission denied/);
  // no payment details, no booking: the function without them is closed to everyone, signed in or not
  for (const who of ['pia', 'admin', null]) {
    await fails(as(who, `select public.submit_registration('oneday', 0, null, null, '{paper,workshop-core,quiz-fun}')`), /permission denied/);
  }
  const row = (await rpc('admin', 'admin_list_payments')).find((r) => r.id === reg.id);
  assert.deepEqual([row.utr, row.payer, row.status, row.amount, 'shot' in row], ['123456789012', 'R KUMAR', 'pending', 353, false]);
  assert.equal(await rpc('admin', 'admin_payment_shot', reg.id), shot);
  const pass = async () => (await rpc('pia', 'my_pass')).passes[0];
  assert.equal((await pass()).payment, 'pending');

  // a pass works while its payment is unchecked, and stops when it is rejected
  const id = await idOf('pia');
  assert.equal((await rpc('admin', 'scan', id, 'entry', null, 0)).status, 'marked');
  await fails(rpc('admin', 'admin_review_payment', reg.id, 'rejected', ''), /Say why/);
  await rpc('admin', 'admin_review_payment', reg.id, 'rejected', 'Not in the bank record');
  assert.deepEqual([(await pass()).payment, (await pass()).payment_note], ['rejected', 'Not in the bank record']);
  await fails(rpc('admin', 'scan', id, 'entry', null, 0), /Payment rejected/);
  await fails(rpc('admin', 'scan', id, 'event', 'paper', 0), /Payment rejected/);
  assert.equal((await rpc('admin', 'lookup_participant', id)).passes[0].payment, 'rejected');
  await rpc('admin', 'admin_review_payment', reg.id, 'verified', null);
  assert.equal((await rpc('admin', 'scan', id, 'event', 'paper', 0)).status, 'marked');

  // the confirmation e-mail: admins only, approved payments only, with the same QR the person sees in My Pass
  for (const [f, ...a] of [['admin_confirmation', reg.id], ['admin_confirmation_sent', reg.id, users.pia.id]]) await fails(rpc('pia', f, ...a), /Not allowed/);
  for (const who of ['pia', 'admin', null]) await fails(as(who, 'select public._qr_of($1)', [users.pia.id]), /permission denied/);
  const mail = await rpc('admin', 'admin_confirmation', reg.id);
  assert.deepEqual([mail.pass, mail.day, mail.amount, mail.utr, mail.people.length], ['oneday', 0, 353, '123456789012', 1]);
  const [to] = mail.people;
  assert.deepEqual([to.name, to.email, to.optimus_id, to.leader, to.sent, to.token], ['PIA R', 'pia@x.test', id, true, false, await rpc('pia', 'qr_token')]);
  assert.deepEqual(to.events.map((e) => e.title).sort(), ['CyberMotion Workshop', 'IPL Auction', 'Paper Presentation']);
  const mailed = async () => { const r = (await rpc('admin', 'admin_list_payments')).find((x) => x.id === reg.id); return [r.mailed, r.people]; };
  assert.deepEqual(await mailed(), [0, 1]);
  await rpc('admin', 'admin_confirmation_sent', reg.id, users.pia.id);
  assert.deepEqual(await mailed(), [1, 1]);
  await rpc('admin', 'admin_review_payment', reg.id, 'rejected', 'Refunded');   // approved again later: it is sent again
  await fails(rpc('admin', 'admin_confirmation', reg.id), /Approve the payment first/);
  assert.deepEqual(await mailed(), [0, 1]);

  // deleting the registration removes its payment, so the ID can be entered again
  await rpc('admin', 'admin_delete_registration', reg.id);
  assert.ok((await pay('raj', '123456789012')).id);
});
