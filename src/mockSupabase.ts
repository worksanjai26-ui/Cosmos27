/* ------------------------------------------------------------------ *
 *  Development-only stand-in for Supabase, switched on with `?mock` on the dev server.
 *  It lets every screen (My Pass, the scanner, certificates) be seen and clicked through
 *  without a Supabase project. State lives in this browser's localStorage. It is never
 *  part of a production build (supabase.ts only imports it when import.meta.env.DEV).
 * ------------------------------------------------------------------ */
import { isKpr, finalPrice, PASS_BASE, EVENT_SCHEDULE } from './schedule';

type Ev = { event_id: string; day: number; attended: boolean };
type State = {
  user: { id: string; email: string } | null;
  profile: Record<string, string> | null;
  passes: { id?: string; pass: string; day: number | null; team_name: string | null; payment?: string; payment_note?: string | null }[];
  events: Ev[];
  entry: number[];
  marks: Record<string, { by: string; manual: boolean }>;   // who marked what: 'entry:0', 'event:paper'
};
const KEY = 'optimus27.mock';
const SUPER = 'work.sanjai26@gmail.com';
const ADMIN = 'sharvan1845@gmail.com';
// Practice coordinator: may mark gate entry and the IPL Auction, nothing else.
const COORDINATOR = 'coordinator@preview.test';
const MOCK_QR = 'COSMOS27-7F3A91C04E5D28B6A1F09C3E7D5B4826-0123456789ABCDEF0123';
const COORDINATOR_EVENTS = ['quiz-fun'];
const load = (): State => {
  try { return { user: null, profile: null, passes: [], events: [], entry: [], marks: {}, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') }; }
  catch { return { user: null, profile: null, passes: [], events: [], entry: [], marks: {} }; }
};
// Fixed test participants for the certificate page, the same in every browser.
type Tester = { profile: Record<string, string>; passes: State['passes']; events: Ev[] };
const tester = (optimus_id: string, name: string, passes: State['passes'], events: string[], attended: string[] = []): Tester => ({
  profile: { optimus_id, name, email: `${name.toLowerCase().replace(/\s+/g, '.')}@preview.test`, college: 'KPR INSTITUTE' },
  passes,
  events: events.map((event_id) => ({ event_id, day: EVENT_SCHEDULE[event_id]?.day ?? 0, attended: attended.includes(event_id) }))
});
const TESTERS: Tester[] = [
  // one-day pass (Feb 11): Paper Presentation, Technical Workshop, IPL Auction
  tester('COS27-1001', 'JOSEPH VIJAY', [{ pass: 'oneday', day: 0, team_name: null }], ['paper', 'workshop-core', 'quiz-fun']),
  // two-day pass: two of each kind across Feb 11 and 12; attended two of the six
  tester('COS27-2045', 'PRIYA SHARMA', [{ pass: 'twoday', day: null, team_name: null }], ['paper', 'poster', 'workshop-core', 'workshop-track-2', 'photography', 'gaming'], ['paper', 'photography']),
  // exclusive pass: every event except the hackathon (the events come from the pass); attended none
  tester('COS27-3187', 'ARUN KUMAR', [{ pass: 'exclusive', day: null, team_name: null }], []),
  // hackathon pass: the hackathon only
  tester('COS27-4512', 'DIVYA RAMESH', [{ pass: 'hackathon', day: null, team_name: 'CODE TITANS' }], ['hackathon'], ['hackathon'])
];
const TPL_KEY = 'optimus27.mock.certTemplates';
const FB_KEY = 'optimus27.mock.feedback';
const GAL_KEY = 'optimus27.mock.gallery';
const PAY_KEY = 'optimus27.mock.payments';
const FOOD_KEY = 'optimus27.mock.food';
const readJson = <T,>(k: string, d: T): T => { try { return JSON.parse(localStorage.getItem(k) ?? 'null') ?? d; } catch { return d; } };
const titleOf = (id: string) => (id === 'quiz-fun' ? 'IPL Auction' : id.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()));

// The dev server's account chooser (Google's own page is used on the live site): a plain "pick an account" card.
const chooseAccount = () => new Promise<string | null>((resolve) => {
  const wrap = document.createElement('div');
  wrap.setAttribute('role', 'dialog');
  wrap.setAttribute('aria-label', 'Sign in');
  wrap.style.cssText = 'position:fixed;inset:0;z-index:100000;display:flex;align-items:center;justify-content:center;background:rgba(2,6,23,.75);font-family:Manrope,system-ui,sans-serif';
  const COLS = ['#1a73e8', '#188038', '#a142f4'];
  const row = (name: string, email: string, k: number) =>
    `<button data-email="${email}" style="display:flex;width:100%;gap:12px;align-items:center;padding:11px 20px;border:0;border-top:1px solid #e8eaed;background:#fff;text-align:left;cursor:pointer" onmouseover="this.style.background='#f6f8fc'" onmouseout="this.style.background='#fff'">` +
    `<span style="flex:none;width:34px;height:34px;border-radius:50%;background:${COLS[k % 3]};color:#fff;display:flex;align-items:center;justify-content:center;font-weight:600;font-size:15px">${name[0].toUpperCase()}</span>` +
    `<span style="min-width:0"><span style="display:block;font-size:14px;color:#202124;font-weight:600">${name}</span><span style="display:block;font-size:12.5px;color:#5f6368">${email}</span></span></button>`;
  wrap.innerHTML =
    '<div style="width:min(92vw,400px);background:#fff;border-radius:14px;overflow:hidden;box-shadow:0 20px 60px rgba(0,0,0,.4)">' +
    '<div style="padding:24px 20px 16px;text-align:center"><div style="font-size:22px;color:#202124;font-weight:500">Choose an account</div>' +
    '<div style="font-size:14px;color:#5f6368;margin-top:6px">to continue to COSMOS\'27</div></div>' +
    row('Sharvan', ADMIN, 0) + row('IPL Auction coordinator', COORDINATOR, 2) + row('Participant', 'participant@preview.test', 1) +
    '<form style="display:flex;gap:8px;padding:12px 20px;border-top:1px solid #e8eaed"><input type="email" required placeholder="Use another account" style="flex:1;min-width:0;padding:9px 12px;border:1px solid #dadce0;border-radius:8px;font-size:13.5px;color:#202124"/>' +
    '<button style="padding:9px 16px;border:0;border-radius:8px;background:#1a73e8;color:#fff;font-size:13.5px;font-weight:600;cursor:pointer">Next</button></form>' +
    '<button data-cancel style="width:100%;padding:12px;border:0;border-top:1px solid #e8eaed;background:#fff;color:#1a73e8;font-size:13.5px;font-weight:600;cursor:pointer">Cancel</button></div>';
  const done = (v: string | null) => { wrap.remove(); resolve(v); };
  wrap.querySelectorAll<HTMLButtonElement>('button[data-email]').forEach((b) => b.addEventListener('click', () => done(b.dataset.email!)));
  wrap.querySelector('[data-cancel]')!.addEventListener('click', () => done(null));
  wrap.querySelector('form')!.addEventListener('submit', (e) => { e.preventDefault(); const v = (wrap.querySelector('input') as HTMLInputElement).value.trim().toLowerCase(); if (v) done(v); });
  document.body.appendChild(wrap);
});

/** The test bar (TestBar.tsx) signs these in with one click. */
export const PRACTICE_ACCOUNTS = { admin: ADMIN, coordinator: COORDINATOR, participant: 'participant@preview.test' };
export const practiceAs = (who: keyof typeof PRACTICE_ACCOUNTS | null) => {
  const s = load(), email = who && PRACTICE_ACCOUNTS[who];
  localStorage.setItem(KEY, JSON.stringify({ ...s, user: email ? { id: 'mock-' + email, email } : null }));
};

export const createMock = (practice = false) => {
  let s = load();
  const save = () => localStorage.setItem(KEY, JSON.stringify(s));
  const listeners = new Set<(e: string, session: { user: State['user'] } | null) => void>();
  const emit = () => listeners.forEach((cb) => cb('SIGNED_IN', s.user ? { user: s.user } : null));

  const fail = (message: string) => ({ data: null, error: { code: 'P0001', message } });
  const ok = (data: unknown) => ({ data, error: null });
  let admins = ['srsanthosh7117@gmail.com', 'work.sanjai26@gmail.com', 'sharvan.explore@gmail.com', ADMIN];
  let scanners: { optimus_id: string; name: string; email: string; college: string; granted_by: string; granted_at: string }[] = [];

  // The same answers as the real database about who may scan (current_staff and scan in supabase/schema.sql).
  const isAdmin = () => !!s.user && admins.includes(s.user.email);
  const isCoordinator = () => s.user?.email === COORDINATOR;
  const refuseScan = (a: Record<string, unknown>) =>
    !isAdmin() && !isCoordinator() ? fail('You are not on the staff list. Ask an admin to add your Google account.')
      : a.p_mode === 'event' && !isAdmin() && !COORDINATOR_EVENTS.includes(String(a.p_event_id)) ? fail('You are not assigned to this event.')
      : null;
  const badCode = (code: unknown) => (code === MOCK_QR || /^COS27-\d{4,5}$/i.test(String(code).trim()) ? null : fail('Unreadable QR code.'));
  const typed = (code: unknown) => code !== MOCK_QR;
  // Who a typed ID (or this preview's own QR) belongs to: the preview account, or one of the test participants. Their
  // attendance is kept until the page is reloaded; the preview account's is saved.
  const testerDays = new Map<string, number[]>();
  const NOBODY = 'No participant has this Cosmos ID.';
  const person = (code: unknown) => {
    const id = /COS27-\d{4,5}/i.exec(String(code))?.[0].toUpperCase() ?? 'COS27-1001';
    const t = id === 'COS27-1001' ? undefined : TESTERS.find((x) => x.profile.optimus_id === id);
    if (!t && id !== 'COS27-1001') return null;
    if (t && !testerDays.has(id)) testerDays.set(id, []);
    return { id, name: t?.profile.name ?? s.profile?.name ?? 'ASHA RAMAN', college: t?.profile.college ?? s.profile?.college ?? 'KPR INSTITUTE', passes: (t?.passes ?? s.passes).map(({ pass, day, payment }) => ({ pass, day, ...(payment ? { payment } : {}) })), events: t?.events ?? s.events, entry: t ? testerDays.get(id)! : s.entry };
  };

  const rpc = async (fn: string, a: Record<string, unknown> = {}) => {
    await new Promise((r) => setTimeout(r, 250));
    // DevTools > Network > Offline works here too, so the scanner's retrying can be tried out.
    if (!navigator.onLine) return { data: null, error: { code: '', message: 'TypeError: Failed to fetch' } };
    switch (fn) {
      case 'issue_optimus_id':
        s.profile = { optimus_id: 'COS27-1001', name: a.p_name as string, email: s.user!.email, phone: a.p_phone as string, college: a.p_college as string, created_at: new Date().toISOString() };
        save();
        return ok(s.profile);
      case 'check_members':
        return ok((a.p_members as unknown[]).map(() => 'ok'));
      case 'check_registration': {
        const hack = a.p_pass === 'hackathon';
        if (hack && isKpr(s.profile?.college ?? '')) return fail('The hackathon pass is not allowed for KPR students.');
        if (s.passes.some((p) => (p.pass === 'hackathon') === hack)) return fail(hack ? 'You are already in a team for the hackathon.' : 'You already hold a fest pass.');
        return ok({ amount: finalPrice(a.p_pass as keyof typeof PASS_BASE) * (a.p_pass === 'hackathon' ? 1 + (a.p_members as unknown[]).length : 1) });
      }
      case 'admin_list_payments':
        return isAdmin() ? ok(readJson<Record<string, unknown>[]>(PAY_KEY, []).map(({ shot: _shot, ...r }) => ({ people: 1, mailed: 0, ...r }))) : fail('Not allowed.');
      case 'admin_payment_shot':
        return isAdmin() ? ok(readJson<Record<string, unknown>[]>(PAY_KEY, []).find((r) => r.id === a.p_id)?.shot ?? null) : fail('Not allowed.');
      case 'admin_review_payment': {
        if (!isAdmin()) return fail('Not allowed.');
        const note = a.p_status === 'rejected' ? a.p_note : null;
        if (a.p_status === 'rejected' && !note) return fail('Say why the payment is rejected.');
        localStorage.setItem(PAY_KEY, JSON.stringify(readJson<Record<string, unknown>[]>(PAY_KEY, []).map((r) => (r.id === a.p_id ? { ...r, status: a.p_status, note, mailed: a.p_status === 'verified' ? r.mailed ?? 0 : 0, reviewed_by: s.user!.email, reviewed_at: new Date().toISOString() } : r))));
        s.passes.forEach((p) => { if (p.id === a.p_id) { p.payment = a.p_status as string; p.payment_note = note as string | null; } });
        save();
        return ok({ ok: true });
      }
      case 'submit_paid_registration':
      case 'submit_registration': {
        const pass = a.p_pass as string;
        const ids = pass === 'hackathon' ? ['hackathon']
          : pass === 'exclusive' ? Object.keys(EVENT_SCHEDULE).filter((id) => id !== 'hackathon')
          : (a.p_events as string[]);
        const id = crypto.randomUUID(), paidFor = fn === 'submit_paid_registration';
        if (paidFor) {
          const all = readJson<Record<string, unknown>[]>(PAY_KEY, []);
          if (all.some((r) => r.utr === a.p_utr)) return fail('This UPI reference number has already been used for another pass.');
          localStorage.setItem(PAY_KEY, JSON.stringify([{ id, optimus_id: s.profile?.optimus_id, name: s.profile?.name, phone: s.profile?.phone, college: s.profile?.college, pass, day: a.p_day ?? null,
            team_name: a.p_team_name ?? null, amount: finalPrice(pass as keyof typeof PASS_BASE) * (pass === 'hackathon' ? 1 + (a.p_members as unknown[]).length : 1), registered_at: new Date().toISOString(),
            utr: a.p_utr, payer: a.p_payer, shot: a.p_shot, status: 'pending', note: null, reviewed_by: null, reviewed_at: null }, ...all]));
        }
        s.passes.push({ id, pass, day: (a.p_day as number | null) ?? null, team_name: (a.p_team_name as string | null) ?? null, ...(paidFor ? { payment: 'pending', payment_note: null } : {}) });
        ids.forEach((id) => { if (!s.events.some((e) => e.event_id === id)) s.events.push({ event_id: id, day: EVENT_SCHEDULE[id].day, attended: false }); });
        save();
        return ok({ id: 'mock-registration', amount: finalPrice(pass as keyof typeof PASS_BASE) * (pass === 'hackathon' ? 1 + (a.p_members as unknown[]).length : 1) });
      }
      case 'my_pass':
        return ok({ events: [...s.events].sort((x, y) => x.day - y.day), entry_days: s.entry, passes: s.passes });
      case 'qr_token': {
        // Same shape as the real one: a code that says nothing about the person, then a signature.
        return ok(MOCK_QR);
      }
      case 'lookup_participant': {
        const no = refuseScan({}) ?? badCode(a.p_code);
        if (no) return no;
        const who = person(a.p_code);
        if (!who) return fail(NOBODY);
        return ok({
          optimus_id: who.id, name: who.name, college: who.college,
          manual: typed(a.p_code), passes: who.passes,
          events: [...who.events].sort((x, y) => x.day - y.day).map((e) => ({ event_id: e.event_id, title: titleOf(e.event_id), day: e.day, attended: e.attended })),
          entry_days: [...who.entry]
        });
      }
      case 'unmark_attendance': {
        const no = refuseScan(a);
        if (no) return no;
        const day = a.p_day as number;
        const who = person(a.p_optimus_id);
        if (!who) return fail(NOBODY);
        let n = 0;
        if (a.p_mode === 'entry') { if (who.entry.includes(day)) { who.entry.splice(who.entry.indexOf(day), 1); n = 1; } }
        else who.events.forEach((e) => { if (e.event_id === a.p_event_id && e.attended) { e.attended = false; n = 1; } });
        save();
        return ok({ status: n ? 'unmarked' : 'none' });
      }
      case 'scan': {
        const no = refuseScan(a) ?? badCode(a.p_code);
        if (no) return no;
        const day = a.p_day as number;
        const who = person(a.p_code);
        if (!who) return fail(NOBODY);
        const mark = { by: s.user!.email, manual: typed(a.p_code) };
        const mine = (k: string) => (s.marks[k]?.by === s.user!.email ? k : null);   // the row's id, when it is ours to undo
        const base = { optimus_id: who.id, name: who.name, college: who.college, manual: mark.manual, day, passes: who.passes };
        if (a.p_mode === 'entry') {
          const k = `${who.id}|entry|${day}`;
          if (who.entry.includes(day)) return ok({ ...base, status: 'already', at: new Date().toISOString(), attendance_id: mine(k) });
          who.entry.push(day); s.marks[k] = mark; save();
          return ok({ ...base, status: 'marked', at: new Date().toISOString(), attendance_id: k });
        }
        const id = a.p_event_id as string;
        const ev = who.events.find((e) => e.event_id === id);
        const withEv = { ...base, event_id: id, event_title: titleOf(id) };
        if (!ev) return ok({ ...withEv, status: 'not-registered', registered: who.events.map((e) => titleOf(e.event_id)) });
        if (ev.day !== day) return ok({ ...withEv, status: 'wrong-day', event_day: ev.day });
        const k = `${who.id}|event|${id}`;
        if (ev.attended) return ok({ ...withEv, status: 'already', at: new Date().toISOString(), attendance_id: mine(k) });
        ev.attended = true; s.marks[k] = mark; save();
        return ok({ ...withEv, status: 'marked', at: new Date().toISOString(), attendance_id: k, warnings: who.entry.includes(day) ? [] : ['no-gate-entry'] });
      }
      case 'undo_scan': {
        const no = refuseScan({});
        if (no) return no;
        const k = String(a.p_attendance_id);
        if (!isAdmin() && s.marks[k]?.by !== s.user!.email) return fail('You cannot undo this scan.');
        const [pid, kind, what] = k.split('|');
        const who = person(pid);
        if (!who) return fail(NOBODY);
        if (kind === 'entry') { const i = who.entry.indexOf(Number(what)); if (i >= 0) who.entry.splice(i, 1); }
        else who.events.forEach((e) => { if (e.event_id === what) e.attended = false; });
        save();
        return ok({ ok: true });
      }
      // Certificates: the preview participant is COS27-1001 with the name on the preview profile. The events come
      // only after the feedback form (kept in this browser, like the certificate designs).
      case 'claim_certificates':
      case 'submit_feedback': {
        const id = String(a.p_optimus_id ?? '').trim().toUpperCase();
        const nm = String(a.p_name ?? '').trim().replace(/\s+/g, ' ');
        // Either a fixed test participant (works in any browser) or the profile made in this browser.
        const who = TESTERS.find((t) => t.profile.optimus_id === id && t.profile.name === nm)
          ?? (s.profile && id === 'COS27-1001' && nm === s.profile.name ? { profile: s.profile, passes: s.passes, events: s.events } : null);
        if (!who) {
          return fail('This Cosmos ID and name do not belong to the same participant. Check both (name exactly as registered) and try again.');
        }
        const passes = [...new Set(who.passes.map((p) => p.pass))].sort();
        const ids = new Set<string>();
        for (const p of passes) {
          if (p === 'hackathon') ids.add('hackathon');
          else if (p === 'exclusive') Object.keys(EVENT_SCHEDULE).filter((e) => e !== 'hackathon').forEach((e) => ids.add(e));
        }
        if (passes.some((p) => p === 'oneday' || p === 'twoday')) who.events.forEach((e) => { if (e.event_id !== 'hackathon' || passes.includes('hackathon')) ids.add(e.event_id); });
        const all = [...ids].map((e) => ({ event_id: e, title: titleOf(e), day: EVENT_SCHEDULE[e]?.day ?? 0 })).sort((x, y) => x.day - y.day);
        // a certificate only for the events where the person was marked present
        const was = (e: { event_id: string }) => who.events.some((x) => x.event_id === e.event_id && x.attended);
        const events = all.filter(was), missed = all.filter((e) => !was(e));
        const feedback = readJson<Record<string, unknown>[]>(FB_KEY, []);
        if (fn === 'submit_feedback') {
          if (!passes.length) return fail('This Cosmos ID has no registered pass, so there is no certificate.');
          const rating = Number(a.p_rating);
          if (!(rating >= 1 && rating <= 5)) return fail('Rate the fest from 1 to 5 stars.');
          if (!['yes', 'maybe', 'no'].includes(String(a.p_recommend))) return fail('Say whether you would recommend COSMOS to a friend.');
          if (!EVENT_SCHEDULE[String(a.p_best_event ?? '')]) return fail('Pick your favourite event.');
          if (!String(a.p_liked ?? '').trim()) return fail('Tell us what you liked most.');
          if (!String(a.p_improve ?? '').trim()) return fail('Tell us what we can do better.');
          if (!feedback.some((f) => f.optimus_id === id && f.name === nm)) {
            feedback.unshift({
              optimus_id: id, name: nm, email: who.profile.email, college: who.profile.college, passes, events: events.map((e) => e.event_id),
              rating, best_event: a.p_best_event || null, liked: String(a.p_liked ?? '').trim(), improve: String(a.p_improve ?? '').trim(),
              recommend: a.p_recommend, created_at: new Date().toISOString()
            });
            localStorage.setItem(FB_KEY, JSON.stringify(feedback));
          }
        }
        const done = readJson<Record<string, unknown>[]>(FB_KEY, []).some((f) => f.optimus_id === id && f.name === nm);
        return ok({ optimus_id: id, name: nm, passes, feedback_done: done, events: done ? events : [], missed: done ? missed : [], attended: events.length });
      }
      // Food survey: same test participants; answers kept in this browser.
      case 'food_answer':
      case 'submit_food_survey': {
        const id = String(a.p_optimus_id ?? '').trim().toUpperCase();
        const nm = String(a.p_name ?? '').trim().replace(/\s+/g, ' ').toUpperCase();
        if (!/^COS27-\d{4,5}$/.test(id)) return fail('Enter a valid Cosmos ID (for example COS27-4821).');
        const tester = TESTERS.find((t) => t.profile.optimus_id === id && t.profile.name === nm);
        const who = tester?.profile ?? (s.profile && id === 'COS27-1001' && nm === s.profile.name ? s.profile : null);
        if (!who) return fail('This Cosmos ID and name do not belong to the same participant. Check both (name exactly as registered) and try again.');
        const all = readJson<Record<string, unknown>[]>(FOOD_KEY, []);
        if (fn === 'submit_food_survey') {
          if (a.p_need == null) return fail('Say whether you will take the food token.');
          const passes = [...new Set((tester?.passes ?? s.passes).map((x) => x.pass))];
          const row = { optimus_id: id, name: nm, phone: who.phone, email: who.email, college: who.college, need: !!a.p_need, passes, updated_at: new Date().toISOString() };
          localStorage.setItem(FOOD_KEY, JSON.stringify([row, ...all.filter((r) => r.optimus_id !== id)]));
        }
        const mine = readJson<Record<string, unknown>[]>(FOOD_KEY, []).find((r) => r.optimus_id === id);
        return ok({ optimus_id: id, name: nm, answer: mine ? { need: mine.need, updated_at: mine.updated_at } : null });
      }
      case 'site_status':
      case 'admin_set_site_flag': {
        const cur = readJson<{ maintenance: boolean; hackathon_closed?: boolean; events_closed?: boolean }>('optimus27.mock.site', { maintenance: false });
        if (fn === 'admin_set_site_flag') {
          if (a.p_flag === 'maintenance') cur.maintenance = !!a.p_on;
          else if (a.p_flag === 'hackathon_closed' || a.p_flag === 'events_closed') cur[a.p_flag] = !!a.p_on;
          else return fail('Unknown setting.');
          localStorage.setItem('optimus27.mock.site', JSON.stringify(cur));
        }
        return ok({ maintenance: cur.maintenance, hackathon_open: !cur.hackathon_closed, events_open: !cur.events_closed, registrations_open: !(cur.hackathon_closed && cur.events_closed), payments: true });
      }
      case 'add_view_time': {
        if (isAdmin() || isCoordinator()) return ok(false);
        const all = readJson<Record<string, number>>('optimus27.mock.view', {}), who = s.user?.email ?? 'guest';
        localStorage.setItem('optimus27.mock.view', JSON.stringify({ ...all, [who]: (all[who] ?? 0) + Number(a.p_seconds) }));
        return ok(true);
      }
      case 'admin_view_time': {
        if (!isAdmin()) return fail('Not allowed.');
        const { guest = 0, ...rest } = readJson<Record<string, number>>('optimus27.mock.view', {});
        const now = new Date().toISOString(), people = Object.entries(rest).map(([email, seconds]) => ({ name: s.profile?.name ?? null, optimus_id: s.profile?.optimus_id ?? null, email, college: s.profile?.college ?? null, seconds, today: seconds, last_at: now }));
        const total = guest + people.reduce((n, p) => n + p.seconds, 0), visitors = people.length + (guest ? 1 : 0);
        return ok({ seconds: total, today: total, visitors, guests: { visitors: guest ? 1 : 0, seconds: guest, today: guest }, days: total ? [{ day: now.slice(0, 10), seconds: total, visitors }] : [], people });
      }
      case 'admin_list_food':
        return ok(readJson(FOOD_KEY, []));
      // Gallery: kept in this browser (previews and large versions), like the certificate designs.
      case 'gallery_list':
        return ok(readJson<Record<string, unknown>[]>(GAL_KEY, []).map(({ image: _image, ...rest }) => rest));
      case 'gallery_photo':
        return ok((readJson<Record<string, unknown>[]>(GAL_KEY, []).find((g) => g.id === a.p_id)?.image as string) ?? null);
      case 'admin_gallery_add': {
        const all = readJson<Record<string, unknown>[]>(GAL_KEY, []);
        const item = { id: crypto.randomUUID(), thumb: a.p_thumb, image: a.p_image, caption: String(a.p_caption ?? '').trim().slice(0, 80), tag: String(a.p_tag ?? '').trim().slice(0, 30) };
        try { localStorage.setItem(GAL_KEY, JSON.stringify([...all, item])); } catch { return fail('Preview storage is full: remove a photo first.'); }
        return ok({ id: item.id });
      }
      case 'admin_gallery_update': {
        const all = readJson<Record<string, unknown>[]>(GAL_KEY, []).map((g) => (g.id === a.p_id ? { ...g, caption: String(a.p_caption ?? '').trim(), tag: String(a.p_tag ?? '').trim() } : g));
        localStorage.setItem(GAL_KEY, JSON.stringify(all));
        return ok({ ok: true });
      }
      case 'admin_gallery_reorder': {
        const all = readJson<Record<string, unknown>[]>(GAL_KEY, []);
        const ids = a.p_ids as string[];
        localStorage.setItem(GAL_KEY, JSON.stringify([...all].sort((x, y) => ids.indexOf(x.id as string) - ids.indexOf(y.id as string))));
        return ok({ ok: true });
      }
      case 'admin_gallery_delete':
        localStorage.setItem(GAL_KEY, JSON.stringify(readJson<Record<string, unknown>[]>(GAL_KEY, []).filter((g) => g.id !== a.p_id)));
        return ok({ ok: true });
      case 'admin_list_feedback':
        return ok(readJson(FB_KEY, []));
      case 'certificate_template':
        return ok(readJson<Record<string, unknown>>(TPL_KEY, {})[String(a.p_event_id)] ?? null);
      case 'admin_certificate_templates':
        return ok(Object.entries(readJson<Record<string, { updated_at: string }>>(TPL_KEY, {})).map(([event_id, t]) => ({ event_id, updated_at: t.updated_at, updated_by: SUPER })));
      case 'admin_save_certificate_template': {
        const all = readJson<Record<string, unknown>>(TPL_KEY, {});
        all[String(a.p_event_id)] = { event_id: a.p_event_id, image: a.p_image, layout: a.p_layout, updated_at: new Date().toISOString() };
        try { localStorage.setItem(TPL_KEY, JSON.stringify(all)); } catch { return fail('Preview storage is full: remove a design first.'); }
        return ok({ ok: true });
      }
      case 'admin_delete_certificate_template': {
        const all = readJson<Record<string, unknown>>(TPL_KEY, {});
        delete all[String(a.p_event_id)];
        localStorage.setItem(TPL_KEY, JSON.stringify(all));
        return ok({ ok: true });
      }
      case 'my_access': {
        // the admins on the preview's list are staff; any other account is an ordinary participant
        return ok({
          admin: isAdmin(), super: s.user?.email === SUPER, scanner: false,
          role: isAdmin() ? 'admin' : isCoordinator() ? 'coordinator' : null, event_ids: isCoordinator() && !isAdmin() ? COORDINATOR_EVENTS : []
        });
      }
      case 'admin_list_scanners':
        return ok(scanners);
      case 'admin_grant_scanner': {
        const id = String(a.p_optimus_id ?? '').trim().toUpperCase();
        if (!/^COS27-\d{4,5}$/.test(id)) return fail('Enter a valid Cosmos ID (for example COS27-4821).');
        if (scanners.some((g) => g.optimus_id === id)) return fail(`${id} already has attendance-portal access.`);
        const name = id === 'COS27-1001' ? s.profile?.name ?? 'ASHA RAMAN' : 'PREVIEW PARTICIPANT';
        scanners.unshift({ optimus_id: id, name, email: `${id.toLowerCase()}@preview.test`, college: 'KPR INSTITUTE', granted_by: s.user?.email ?? '', granted_at: new Date().toISOString() });
        return ok({ optimus_id: id, name });
      }
      case 'admin_revoke_scanner': {
        const before = scanners.length;
        scanners = scanners.filter((g) => g.optimus_id !== String(a.p_optimus_id).toUpperCase());
        return scanners.length < before ? ok({ ok: true }) : fail('This Cosmos ID does not have attendance-portal access.');
      }
      case 'admin_list_admins':
        return ok([...admins].sort((x, y) => Number(y === SUPER) - Number(x === SUPER)).map((e) => ({ email: e, optimus_id: null, name: null, me: e === s.user?.email, super: e === SUPER })));
      case 'admin_add_admin': {
        const v = String(a.p_who ?? '').trim();
        const email = /^COS27-\d{4,5}$/i.test(v) ? `${v.toLowerCase()}@preview.test` : v.toLowerCase();
        if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return fail('Enter an Cosmos ID (COS27-4821) or a Google e-mail.');
        if (admins.includes(email)) return fail(`${email} is already an admin.`);
        admins.push(email);
        return ok({ email, optimus_id: null, name: null });
      }
      case 'admin_remove_admin': {
        const email = String(a.p_email).toLowerCase();
        if (email === SUPER) return fail('The super admin cannot be removed.');
        if (email === s.user?.email) return fail('You cannot remove yourself. Ask another admin to do it.');
        admins = admins.filter((e) => e !== email);
        return ok({ ok: true });
      }
      default:
        return fail('Not available in preview mode.');
    }
  };

  // from('table').select()...: every chained call returns the builder; awaiting it gives the table's rows.
  const from = (table: string) => {
    let single = false;
    const result = () => {
      if (table === 'profiles') return single ? s.profile : s.profile ? [s.profile] : [];
      if (table === 'staff') return single ? { role: 'admin', event_ids: [] } : [];
      const me = { optimus_id: 'COS27-1001', name: s.profile?.name ?? 'ASHA RAMAN', college: s.profile?.college ?? 'KPR INSTITUTE', email: s.user?.email ?? '', phone: s.profile?.phone ?? '' };
      if (table === 'attendance' && s.profile) {
        const at = new Date().toISOString();
        const row = (kind: 'entry' | 'event', event_id: string | null, day: number) => ({ kind, event_id, day, scanned_at: at,
          scanned_by: s.marks[`COS27-1001|${kind}|${event_id ?? day}`]?.by ?? 'gate@kpr.test', manual: s.marks[`COS27-1001|${kind}|${event_id ?? day}`]?.manual ?? true, profiles: me });
        return [...s.entry.map((d) => row('entry', null, d)), ...s.events.filter((e) => e.attended).map((e) => row('event', e.event_id, e.day))];
      }
      if (table === 'registrations' && s.profile) {
        return s.passes.map((p, i) => ({ id: 'mock-' + i, created_at: new Date().toISOString(), pass: p.pass, day: p.day, team_name: p.team_name, amount: finalPrice(p.pass as keyof typeof PASS_BASE), leader: me, registration_members: [{ profiles: me }] }));
      }
      return single ? null : [];
    };
    // Event edits (and the footer's social links) are kept in this browser, so they can be tried out.
    const OV_KEY = 'optimus27.mock.overrides';
    const readOv = (): Record<string, Record<string, unknown>> => { try { return JSON.parse(localStorage.getItem(OV_KEY) ?? '{}'); } catch { return {}; } };
    let write: (() => void) | null = null;
    const builder: Record<string, unknown> = {};
    for (const m of ['select', 'order', 'returns', 'is', 'insert', 'update']) builder[m] = () => builder;
    builder.upsert = (row: { id: string; data: Record<string, unknown> }) => {
      if (table === 'event_overrides') write = () => localStorage.setItem(OV_KEY, JSON.stringify({ ...readOv(), [row.id]: row.data }));
      return builder;
    };
    // Announcements too, newest first.
    const AN_KEY = 'optimus27.mock.announcements';
    type An = { id: string; message: string; active: boolean; created_at: string };
    const readAn = (): An[] => { try { return JSON.parse(localStorage.getItem(AN_KEY) ?? '[]'); } catch { return []; } };
    const saveAn = (rows: An[]) => localStorage.setItem(AN_KEY, JSON.stringify(rows));
    let anChange: Partial<An> | 'delete' | null = null;
    if (table === 'announcements') {
      builder.insert = (row: { message: string; active: boolean }) => {
        write = () => saveAn([{ id: crypto.randomUUID(), message: row.message, active: row.active, created_at: new Date().toISOString() }, ...readAn()]);
        return builder;
      };
      builder.update = (patch: Partial<An>) => { anChange = patch; write = () => {}; return builder; };
    }
    builder.delete = () => {
      if (table === 'event_overrides') write = () => {};
      if (table === 'announcements') { anChange = 'delete'; write = () => {}; }
      return builder;
    };
    builder.eq = (col: string, val: string) => {
      if (table === 'event_overrides' && write && col === 'id') write = () => { const o = readOv(); delete o[val]; localStorage.setItem(OV_KEY, JSON.stringify(o)); };
      if (table === 'announcements' && anChange && col === 'id') {
        const change = anChange;
        write = () => saveAn(change === 'delete' ? readAn().filter((a) => a.id !== val) : readAn().map((a) => (a.id === val ? { ...a, ...change } : a)));
      }
      return builder;
    };
    builder.maybeSingle = () => { single = true; return builder; };
    builder.then = (res: (v: unknown) => unknown) => {
      if (write) { write(); return Promise.resolve(ok(null)).then(res); }
      if (table === 'event_overrides') return Promise.resolve(ok(Object.entries(readOv()).map(([id, data]) => ({ id, data })))).then(res);
      if (table === 'announcements') return Promise.resolve(ok(readAn())).then(res);
      return Promise.resolve(ok(result())).then(res);
    };
    return builder;
  };

  const auth = {
    onAuthStateChange: (cb: (e: string, session: { user: State['user'] } | null) => void) => {
      listeners.add(cb);
      setTimeout(() => cb('INITIAL_SESSION', s.user ? { user: s.user } : null), 0);
      return { data: { subscription: { unsubscribe: () => listeners.delete(cb) } } };
    },
    getSession: async () => ({ data: { session: s.user ? { user: s.user } : null }, error: null }),
    signInWithOAuth: async () => {
      // No Google on the dev server: a stand-in for Google's account chooser, so you pick who signs in.
      if (!practice) return fail('Google sign-in is not connected on this computer yet. Add the two Supabase values to .env.local and restart the site.');
      const email = await chooseAccount();
      if (!email) return { error: { message: 'Sign-in cancelled.' } };
      s.user = { id: 'mock-' + email, email };
      save(); emit();
      return { error: null };
    },
    signOut: async () => { s = { user: null, profile: s.profile, passes: s.passes, events: s.events, entry: s.entry, marks: s.marks }; save(); emit(); return { error: null }; }
  };

  // the confirmation e-mail: nothing is sent, the payment is only marked as e-mailed
  const functions = { invoke: async (_name: string, o: { body: { id: string } }) => {
    const rows = readJson<Record<string, unknown>[]>(PAY_KEY, []);
    localStorage.setItem(PAY_KEY, JSON.stringify(rows.map((r) => (r.id === o.body.id ? { ...r, mailed: 1 } : r))));
    return { data: { sent: [`${s.user?.email} (practice, nothing was sent)`], failed: [] }, error: null };
  } };
  return { functions, rpc, from, auth } as never;
};
