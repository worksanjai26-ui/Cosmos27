import { Choose } from './Choose';
import React, { useState, useEffect, useRef, useCallback } from 'react';
import { ScanLine, ArrowLeft, LogOut, Camera, CameraOff, Check, X, Keyboard, CircleCheck, CircleX, Undo2, RefreshCw, CornerDownLeft } from 'lucide-react';
import {
  BACKEND_ENABLED, AuthUser, StaffInfo, Lookup, watchUser, signInWithGoogle, signOutUser, backendError,
  fetchMyStaff, lookupParticipant, markPresent, markAbsent, undoScan
} from './backend';
import {
  PendingScan, addPending, isNetworkError, isSignInError, pendingCount, pendingScans, removePending, sendPending, slotOf, withTimeout
} from './scanQueue';
import { Note } from './Note';
import { openSite, markEntered, markStaffView } from './siteSwitch';
import { EVENT_SCHEDULE, passLabel } from './schedule';
import { HEROES, FEST_DAYS } from './App';

/* ------------------------------------------------------------------ *
 *  /#scan — the coordinators' attendance screen.
 *
 *  Scan (or type) a participant's QR and the screen shows who they are and the events they
 *  booked. The coordinator then decides with one tap: YES, present, or NO, absent. A YES can be undone.
 *  With no connection the look-up retries by itself, and answers wait in scanQueue.ts until they are saved.
 *  Coordinators and admins sign in with Google. Whether an account may scan, and which
 *  events it may mark, is decided by the `staff` table on the server; this page only reads
 *  the answer to decide what to show.
 * ------------------------------------------------------------------ */

const panel = 'rounded-2xl bg-slate-900 border border-slate-800';
const lbl = 'text-[10px] font-mono tracking-widest text-slate-400 block mb-1.5';
const eventTitle = (id: string) => HEROES.flatMap((h) => h.events).find((e) => e.id === id)?.title ?? id;

// Which fest day the scanner marks, set by the date in India time (no choice): day 1 (Feb 11) up to and including
// Feb 11, 2027, day 2 (Feb 12) from Feb 12 on.
const festDayNow = (): number => {
  const ymd = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
  return ymd >= '2027-02-12' ? 1 : 0;
};

type Mode = 'entry' | 'event';
type Outcome = 'present' | 'already' | 'absent' | 'waiting' | 'undone' | 'refused';
// The last answer given in this session about one person at one place; key is also the time of the answer. `mark` is the saved attendance row, when it is ours to undo.
type Logged = {
  key: number; name: string; id: string; mode: Mode; eventId: string | null; day: number;
  outcome: Outcome; mark?: string; present: boolean; wasMarked: boolean; undoing?: boolean;
};
// typed: the answer to a typed ID is shown under the ID box, the answer to a scan over the camera; undo: the keys of the log rows
type Flash = { tone: 'ok' | 'warn' | 'bad'; title: string; text: string; typed?: boolean; undo?: number[] };
// The gate's answer, filling the camera's place for a moment: green APPROVED, red for everything else
type Gate = { ok: boolean; title: string; name: string; text: string; key: number };
// One thing that is recorded: the gate, or one of the ticked events.
type Place = { mode: Mode; eventId: string | null; wasMarked: boolean };
const canUndo = (x: Logged) => x.present && !x.undoing && ((x.outcome === 'present' && !!x.mark) || x.outcome === 'waiting');
const RETRY_MS = 4000;
const clock = new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', hour: 'numeric', minute: '2-digit', hour12: true });
const PREFIX = 'COS27-';
/** Only the digits after COS27- (the whole ID may also be typed or pasted). */
const digits = (v: string) => v.replace(/^.*-/, '').replace(/\D/g, '').slice(0, 5);

function Result({ f, onUndo }: { f: Flash; onUndo?: () => void }) {
  const Icon = f.tone === 'bad' ? CircleX : CircleCheck;
  return (
    <div role={f.tone === 'bad' ? 'alert' : 'status'} className={`scan-result is-${f.tone}`}>
      <Icon aria-hidden="true" />
      <div><b>{f.title}</b><span>{f.text}</span></div>
      {onUndo && <button type="button" onClick={onUndo} className="key-sm"><Undo2 aria-hidden="true" /> Undo</button>}
    </div>
  );
}

function SignIn({ message }: { message?: string }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  return (
    <div className="max-w-sm mx-auto mt-14 p-6 rounded-2xl bg-slate-900 border border-amber-500/50 shadow-[0_0_45px_rgba(200,215,255,0.15)] space-y-4">
      <div className="space-y-1">
        <h1 className="text-xl font-black tracking-wide uppercase">Scanner sign in</h1>
        <p className="text-xs text-slate-400">{message ?? 'For event coordinators and organisers. Use the Google account you were added with.'}</p>
      </div>
      {pendingCount() > 0 && <Note tone="warn">{pendingCount()} scan(s) on this phone are not saved yet. Sign in with the account that scanned them to send them.</Note>}
      {error && <Note>{error}</Note>}
      <button
        onClick={() => { setBusy(true); signInWithGoogle().catch((e) => setError(backendError(e))).finally(() => setBusy(false)); }}
        disabled={busy}
        className="w-full py-3 rounded-xl bg-white text-slate-900 text-xs font-black tracking-widest disabled:opacity-60 flex items-center justify-center gap-2"
      >
        <span className="text-base leading-none">G</span> {busy ? 'OPENING GOOGLE…' : 'SIGN IN WITH GOOGLE'}
      </button>
    </div>
  );
}

function Scanner({ user, staff }: { user: AuthUser; staff: StaffInfo }) {
  useEffect(() => { markStaffView(); }, []);   // staff in this tab see the real site even during maintenance
  const eventOptions = staff.role === 'admin' || staff.role === 'scanner' ? Object.keys(EVENT_SCHEDULE) : staff.eventIds;
  const [mode, setMode] = useState<Mode>('entry');
  const [eventId, setEventId] = useState(eventOptions[0] ?? '');
  const [day, setFestDay] = useState(festDayNow);
  // past midnight the scanner moves on to the next day by itself
  useEffect(() => {
    const t = window.setInterval(() => setFestDay(festDayNow()), 30000);
    return () => clearInterval(t);
  }, []);
  const [camOn, setCamOn] = useState(false);
  const [camError, setCamError] = useState('');
  const [manual, setManual] = useState('');
  const [busy, setBusy] = useState(false);
  const [review, setReview] = useState<Lookup | null>(null);   // the participant on screen, waiting for YES / NO
  const [ticks, setTicks] = useState<Record<string, boolean>>({});   // events ticked or unticked by hand on the card; the event being marked starts ticked
  const [flash, setFlash] = useState<Flash | null>(null);
  const [gate, setGate] = useState<Gate | null>(null);
  const gateTimer = useRef(0);
  // who was entered in this browser tab (kept through a refresh)
  const logKey = `cosmos27.scanlog2.${user.uid}`;
  const [log, setLog] = useState<Logged[]>(() => { try { return JSON.parse(sessionStorage.getItem(logKey) ?? '[]'); } catch { return []; } });
  useEffect(() => { try { sessionStorage.setItem(logKey, JSON.stringify(log)); } catch { /* storage blocked */ } }, [log, logKey]);
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  // At a desk with a mouse and keyboard the cursor always waits in the Cosmos ID box: on opening, after every
  // answer and after any click, and typing anywhere on the page goes there. (Not on phones: the keyboard would cover the camera.)
  const idBox = useRef<HTMLInputElement>(null);
  const reviewing = !!review;
  useEffect(() => {
    if (reviewing || !window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
    const busyElsewhere = () => /^(INPUT|SELECT|TEXTAREA)$/.test(document.activeElement?.tagName ?? '');
    const focus = () => idBox.current?.focus({ preventScroll: true });
    // the event list closes when it loses the cursor, so opening it must not send the cursor to the ID box; picking an event does
    const onList = (e: MouseEvent) => !!(e.target as Element).closest?.('[role="combobox"]');
    const click = (e: MouseEvent) => { if (e.detail && !busyElsewhere() && !onList(e)) focus(); };   // detail 0 = pressed from the keyboard: leave Tab users where they are
    const change = (e: Event) => { if ((e.target as HTMLElement).tagName === 'SELECT') focus(); };
    const key = (e: KeyboardEvent) => { if (/^[0-9]$/.test(e.key) && !e.ctrlKey && !e.metaKey && !e.altKey && !busyElsewhere()) focus(); };
    focus();
    document.addEventListener('click', click); document.addEventListener('change', change);
    document.addEventListener('keydown', key); window.addEventListener('focus', focus);
    return () => {
      document.removeEventListener('click', click); document.removeEventListener('change', change);
      document.removeEventListener('keydown', key); window.removeEventListener('focus', focus);
    };
  }, [reviewing]);
  const cfg = useRef({ mode, eventId, day });
  cfg.current = { mode, eventId, day };
  const hold = useRef(false);   // true while a lookup is running or a participant is on screen
  const lastSeen = useRef({ code: '', at: 0 });
  const flashTimer = useRef(0);
  const scanned = useRef('');          // the QR (or typed ID) of the participant on screen, sent again with YES
  const attempt = useRef(0);           // changes when a look-up is cancelled, which stops its retries
  const [retrying, setRetrying] = useState(false);   // the look-up cannot get through and is trying again
  const [pending, setPending] = useState<PendingScan[]>(() => pendingScans(user.uid));

  const say = (f: Flash | null) => {
    clearTimeout(flashTimer.current);
    setFlash(f);
    if (f) flashTimer.current = window.setTimeout(() => setFlash(null), f.undo ? 10000 : 8000);
  };

  const showGate = (g: Omit<Gate, 'key'> | null) => {
    clearTimeout(gateTimer.current);
    setGate(g && { ...g, key: Date.now() });
    if (g) { gateTimer.current = window.setTimeout(() => setGate(null), 4000); navigator.vibrate?.(g.ok ? 80 : [120, 60, 120]); }
  };

  // Gate entry: recorded by the scan itself, nobody presses anything. Without a pass for today the gate stays shut.
  const enterGate = async (person: Lookup, code: string) => {
    const d = cfg.current.day, place: Place = { mode: 'entry', eventId: null, wasMarked: person.entry_days.includes(d) };
    const no = (title: string, text: string) => showGate({ ok: false, title, name: person.name, text: `${person.optimus_id} · ${text}` });
    const held = person.passes;
    if (held && !place.wasMarked) {
      if (!held.length) { no('NO PASS', 'No pass registered.'); return; }
      if (held.every((x) => x.pass === 'oneday' && x.day !== d)) { no('WRONG DAY', `This pass is for ${FEST_DAYS[1 - d]}.`); return; }
    }
    const pass = held?.length ? passLabel(held) : person.college;
    try {
      const r = await withTimeout(markPresent(code, 'entry', null, d));
      if (r.status === 'already') { no('ALREADY IN', pass); return; }
      record(person, [{ place, outcome: 'present', present: true, mark: r.attendance_id ?? undefined }]);
      showGate({ ok: true, title: 'APPROVED', name: person.name, text: `${person.optimus_id} · ${pass}` });
    } catch (e) {
      if (!offline(e)) { no('NOT APPROVED', backendError(e)); return; }
      if (place.wasMarked) { no('ALREADY IN', pass); return; }
      // kept on this phone and sent again until it is saved, so the queue at the gate can move on
      queue({ code, id: person.optimus_id, name: person.name, mode: 'entry', eventId: null, day: d, present: true, wasMarked: false });
      record(person, [{ place, outcome: 'waiting', present: true }]);
      showGate({ ok: true, title: 'APPROVED', name: person.name, text: `${person.optimus_id} · No connection: saved on this device, sending again.` });
    }
  };
  const enter = useRef(enterGate);
  enter.current = enterGate;

  // Step one: look the QR (or typed ID) up. At an event nothing is recorded yet; at the gate the person goes straight in. With no connection it keeps trying.
  const lookup = useCallback(async (code: string, typed = false) => {
    if (hold.current) return;
    hold.current = true;
    const mine = ++attempt.current;
    setBusy(true);
    say(null);
    showGate(null);
    const gateScan = cfg.current.mode === 'entry';
    while (mine === attempt.current) {
      try {
        const found = await withTimeout(lookupParticipant(code));
        if (mine !== attempt.current) return;
        if (gateScan) {
          setRetrying(false);
          await enter.current(found, code);
          lastSeen.current.at = performance.now();
          hold.current = false;
          break;
        }
        scanned.current = code;
        setTicks({});
        setReview(found);
        navigator.vibrate?.(40);
        break;
      } catch (e) {
        if (mine !== attempt.current) return;
        if (isNetworkError(e)) {
          setRetrying(true);
          await new Promise((r) => setTimeout(r, RETRY_MS));
          continue;
        }
        hold.current = false;
        if (gateScan) { showGate({ ok: false, title: 'NOT APPROVED', name: typed ? code : '', text: backendError(e) }); break; }
        say({ tone: 'bad', title: 'Not entered', text: `${typed ? `${code}: ` : ''}${backendError(e)}`, typed });
        navigator.vibrate?.([120, 60, 120]);
        break;
      }
    }
    if (mine === attempt.current) { setRetrying(false); setBusy(false); }
  }, []);
  const cancelLookup = () => { attempt.current++; hold.current = false; setRetrying(false); setBusy(false); };
  useEffect(() => () => { attempt.current++; clearTimeout(flashTimer.current); clearTimeout(gateTimer.current); }, []);

  // Answers the server does not have yet are sent again every few seconds, and at once when the connection is back.
  const sending = useRef(false);
  const sync = useCallback(async () => {
    if (sending.current) return;
    sending.current = true;
    try {
      await sendPending(
        user.uid,
        (s) => (s.present ? markPresent(s.code, s.mode, s.eventId, s.day) : markAbsent(s.id, s.mode, s.eventId, s.day)),
        backendError,
        (s, r) => setLog((l) => l.map((x) => (x.outcome !== 'waiting' || slotOf(x) !== slotOf(s) ? x
          : !r ? { ...x, outcome: 'refused' }
          : !s.present ? { ...x, outcome: x.present ? 'undone' : 'absent' }
          : { ...x, outcome: s.wasMarked ? 'already' : 'present', mark: s.wasMarked ? undefined : r.attendance_id ?? undefined })))
      );
    } finally {
      sending.current = false;
      const left = pendingScans(user.uid);
      setPending(left);
      // a row waiting for something another tab has already dealt with
      setLog((l) => l.filter((x) => x.outcome !== 'waiting' || left.some((s) => slotOf(s) === slotOf(x))));
    }
  }, [user.uid]);
  useEffect(() => {
    sync();
    const t = window.setInterval(() => { if (pendingScans(user.uid).some((s) => !s.failed)) sync(); }, RETRY_MS);
    window.addEventListener('online', sync);
    return () => { clearInterval(t); window.removeEventListener('online', sync); };
  }, [sync, user.uid]);
  const waiting = pending.filter((s) => !s.failed);
  const refused = pending.filter((s) => s.failed);
  const queue = (s: Omit<PendingScan, 'key' | 'uid'>) => { addPending({ ...s, uid: user.uid }); setPending(pendingScans(user.uid)); };

  // Takes back a YES given in this session.
  const [undoing, setUndoing] = useState(0);
  const undo = async (key: number): Promise<boolean> => {
    const x = log.find((l) => l.key === key);
    if (!x || !canUndo(x) || undoing) return true;
    const change = (outcome: Outcome) => setLog((l) => l.map((y) => (y.key === key ? { ...y, outcome, mark: undefined } : y)));
    const takeBackLater = () => {
      queue({ code: x.id, id: x.id, name: x.name, mode: x.mode, eventId: x.eventId, day: x.day, present: false, wasMarked: false });
      setLog((l) => l.map((y) => (y.key === key ? { ...y, outcome: 'waiting', mark: undefined, undoing: true } : y)));
      say({ tone: 'warn', title: 'Retrying…', text: `No connection. Undoing ${x.name} is saved on this phone. Retrying…` });
    };
    if (x.outcome === 'waiting') {
      const mine = pendingScans(user.uid).find((s) => slotOf(s) === slotOf(x));
      if (!mine || !mine.present) return true;   // just sent, or already being undone
      if (x.wasMarked) {                    // the earlier mark stays: only this answer is dropped
        removePending(mine.key); setPending(pendingScans(user.uid)); change('undone');
      } else takeBackLater();               // it may have reached the server without us hearing back
      return true;
    }
    setUndoing(key);
    try {
      await withTimeout(undoScan(x.mark!));
      change('undone');
      say({ tone: 'warn', title: 'Undone', text: `${x.id} · ${x.name} is not marked present.` });
      return true;
    } catch (e) {
      if (isNetworkError(e) || isSignInError(e)) { takeBackLater(); return true; }
      say({ tone: 'bad', title: 'Not undone', text: backendError(e) });
      return false;
    } finally {
      setUndoing(0);
    }
  };
  const undoAll = async (keys: number[]) => { for (const k of keys) if (!await undo(k)) return; };

  // Adds answers to this session's list: one row per person and place, the newest answer. "Already entered" changes nothing,
  // so an earlier row (and its Undo) stays. Returns the keys of the rows that can be undone.
  const record = (person: Lookup, rows: { place: Place; outcome: Outcome; present: boolean; mark?: string }[]): number[] => {
    const now = Date.now();
    const made = rows.filter((x) => x.outcome !== 'already').map((x, i): Logged => ({
      key: now + i, name: person.name, id: person.optimus_id, mode: x.place.mode, eventId: x.place.eventId, day: cfg.current.day,
      outcome: x.outcome, present: x.present, wasMarked: x.place.wasMarked, mark: x.mark
    }));
    const slots = new Set(made.map(slotOf));
    if (made.length) setLog((l) => [...made, ...l.filter((x) => !slots.has(slotOf(x)))].slice(0, 500));
    return made.filter(canUndo).map((x) => x.key);
  };
  const finish = (person: Lookup, f: Flash) => {
    lastSeen.current.at = performance.now();   // the same QR is still in front of the camera: do not reopen it
    setReview(null);
    hold.current = false;
    say({ ...f, typed: person.manual });
  };
  const placeName = (x: Place) => (x.mode === 'entry' ? 'Gate entry' : eventTitle(x.eventId ?? ''));
  const offline = (e: unknown) => isNetworkError(e) || isSignInError(e);

  // YES: records every place in `places`, one after another.
  const markAll = async () => {
    if (!review || busy || !places.length) return;
    const person = review, d = cfg.current.day, todo = places, rows: Parameters<typeof record>[1] = [], failed: { place: Place; why: string }[] = [];
    let noGate = false, lost = false;
    setBusy(true);
    for (const place of todo) {
      const later = () => {   // kept on this phone and sent again until it is saved, so the queue at the desk can move on
        queue({ code: scanned.current, id: person.optimus_id, name: person.name, mode: place.mode, eventId: place.eventId, day: d, present: true, wasMarked: place.wasMarked });
        rows.push({ place, outcome: 'waiting', present: true });
      };
      if (lost) { later(); continue; }   // no connection: the rest wait as well, without trying each
      try {
        const r = await withTimeout(markPresent(scanned.current, place.mode, place.eventId, d));
        if (r.status === 'marked') { rows.push({ place, outcome: 'present', present: true, mark: r.attendance_id ?? undefined }); noGate ||= !!r.warnings?.includes('no-gate-entry'); }
        else if (r.status === 'already') rows.push({ place, outcome: 'already', present: true });
        else failed.push({ place, why: r.status === 'no-gate-entry' ? 'Not checked in at the gate yet.' : r.status === 'wrong-day' ? 'This event is on another day.' : 'Not registered for this event.' });
      } catch (e) {
        if (offline(e)) { lost = true; later(); } else failed.push({ place, why: backendError(e) });
      }
    }
    setBusy(false);
    const undoKeys = record(person, rows), many = todo.length > 1;
    const names = (xs: { place: Place }[]) => xs.map((x) => placeName(x.place)).join(', ');
    const fresh = rows.filter((x) => x.outcome === 'present');
    const undoable = undoKeys.length ? undoKeys : undefined;
    if (failed.length) {   // the card stays, with what was saved shown as attended
      const ok = new Set(rows.map((x) => x.place.eventId));
      setReview({ ...person, events: person.events.map((e) => (ok.has(e.event_id) ? { ...e, attended: true } : e)) });
      const whys = [...new Set(failed.map((x) => x.why))];
      say({ tone: 'bad', title: rows.length ? 'Some are not entered' : 'Not entered', typed: person.manual, undo: undoable,
        text: many ? `${whys.length === 1 ? `${names(failed)}: ${whys[0]}` : failed.map((x) => `${placeName(x.place)}: ${x.why}`).join(' ')}${rows.length ? ` Entered: ${names(rows)}.` : ''}` : failed[0].why });
      return;
    }
    if (lost) {
      finish(person, { tone: 'warn', title: 'Retrying…', undo: undoable, text: `No connection. ${person.name}: ${many ? names(rows.filter((x) => x.outcome === 'waiting')) : 'present'} is saved on this phone. Retrying…` });
      return;
    }
    if (!fresh.length) { finish(person, { tone: 'warn', title: 'Already entered', text: `${person.optimus_id} · ${person.name} was entered before.` }); return; }
    navigator.vibrate?.(60);
    finish(person, {
      tone: noGate ? 'warn' : 'ok', title: many ? `Entered: ${fresh.length} ${fresh.length === 1 ? 'event' : 'events'}` : 'Entered', undo: undoable,
      text: `${person.optimus_id} · ${person.name}.${many ? ` ${names(fresh)}.` : person.passes?.length ? ` ${passLabel(person.passes)}.` : ''}${noGate ? ' Not checked in at the gate on this day, please send them to the gate desk.' : ''}`
    });
  };

  // NO: absent at the event being marked (the ticks are only for YES).
  const markNo = async () => {
    if (!review || busy) return;
    const person = review, { mode: m, eventId: ev, day: d } = cfg.current, place: Place = { mode: m, eventId: ev, wasMarked: already };
    setBusy(true);
    try {
      await withTimeout(markAbsent(person.optimus_id, m, place.eventId, d));
      record(person, [{ place, outcome: 'absent', present: false }]);
      finish(person, { tone: 'bad', title: 'Not entered', text: `${person.optimus_id} · ${person.name} is marked absent.` });
    } catch (e) {
      if (offline(e)) {
        queue({ code: scanned.current, id: person.optimus_id, name: person.name, mode: m, eventId: place.eventId, day: d, present: false, wasMarked: already });
        record(person, [{ place, outcome: 'waiting', present: false }]);
        finish(person, { tone: 'warn', title: 'Retrying…', text: `No connection. ${person.name}: absent is saved on this phone. Retrying…` });
      } else say({ tone: 'bad', title: 'Not entered', text: backendError(e), typed: person.manual });
    } finally {
      setBusy(false);
    }
  };

  // The card of a typed ID answers to the keyboard: Enter = YES (or cancel, when YES is not possible), Esc = cancel.
  const yesBtn = useRef<HTMLButtonElement>(null), cancelBtn = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!review) return;
    if (review.manual) (yesBtn.current?.disabled ? cancelBtn.current : yesBtn.current)?.focus({ preventScroll: true });
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') cancelReview(); };
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [review]);   // eslint-disable-line react-hooks/exhaustive-deps
  // a held-down Enter must not find someone and mark them in one go
  const noRepeat = (e: React.KeyboardEvent) => { if (e.repeat) e.preventDefault(); };

  const cancelReview = () => { lastSeen.current.at = performance.now(); setReview(null); hold.current = false; };

  // Camera: read frames, look for a QR with jsQR, hand the text to lookup().
  useEffect(() => {
    if (!camOn) return;
    let stop = false, raf = 0, last = 0;
    let stream: MediaStream | undefined;
    const run = async () => {
      try {
        const jsQR = (await import('jsqr')).default;
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false });
        const v = videoRef.current, c = canvasRef.current;
        if (!v || !c || stop) return;
        v.srcObject = stream;
        await v.play();
        const g = c.getContext('2d', { willReadFrequently: true })!;
        const tick = () => {
          if (stop) return;
          const now = performance.now();
          if (!hold.current && now - last > 130 && v.readyState >= 2 && v.videoWidth) {
            last = now;
            const w = 640, h = Math.round((v.videoHeight / v.videoWidth) * w);
            c.width = w; c.height = h;
            g.drawImage(v, 0, 0, w, h);
            const q = jsQR(g.getImageData(0, 0, w, h).data, w, h, { inversionAttempts: 'dontInvert' });
            // The same QR stays in view for a moment after an answer; ignore repeats of it.
            const same = !!q?.data && q.data === lastSeen.current.code;
            // at the gate it has to leave the camera first: held there, it must not turn from APPROVED into ALREADY IN
            if (same && cfg.current.mode === 'entry' && now - lastSeen.current.at < 3000) lastSeen.current.at = now;
            else if (q?.data && !(same && now - lastSeen.current.at < 5000)) {
              lastSeen.current = { code: q.data, at: now };
              lookup(q.data);
            }
          }
          raf = requestAnimationFrame(tick);
        };
        tick();
      } catch {
        setCamError('Cannot open the camera. Allow camera access for this site, or type the Cosmos ID.');
        setCamOn(false);
      }
    };
    setCamError('');
    run();
    return () => { stop = true; cancelAnimationFrame(raf); stream?.getTracks().forEach((t) => t.stop()); };
  }, [camOn, lookup]);

  const seg = (on: boolean) =>
    `scan-seg ${on ? 'scan-seg-on' : 'scan-seg-off'}`;   // the chosen one is the gold plate (like START SCANNING)
  const canEvents = eventOptions.length > 0;

  const shownLog = log.filter((x) => x.mode === mode && x.day === day && (mode === 'entry' || x.eventId === eventId) && x.outcome !== 'undone' && x.outcome !== 'absent');   // the gate, or the event being marked

  // What the coordinator needs to know before pressing YES.
  const booked = review?.events.find((e) => e.event_id === eventId);
  const atGate = !!review?.entry_days.includes(day);
  let blocker = '';
  if (review) {
    if (!booked) blocker = 'Not registered for this event.';
    else if (booked.day !== day) blocker = `This event is on ${FEST_DAYS[booked.day]}, not ${FEST_DAYS[day]}.`;
  }
  const already = !!booked?.attended;
  // The events on the card that can be ticked: today's, not attended yet, and ones this account may mark.
  type Booked = Lookup['events'][number];
  const canTick = (e: Booked) => e.day === day && !e.attended && eventOptions.includes(e.event_id);
  const isTicked = (e: Booked) => canTick(e) && (ticks[e.event_id] ?? e.event_id === eventId);
  const tickable = review?.events.filter(canTick) ?? [], ticked = tickable.filter(isTicked);
  const allTicked = tickable.length > 0 && ticked.length === tickable.length;
  // What YES will record. With nothing ticked and the person already in, YES just says so, as before.
  const places: Place[] = !review ? [] : [
    ...ticked.map((e) => ({ mode: 'event' as const, eventId: e.event_id, wasMarked: false })),
    ...(!ticked.length && booked?.attended && !blocker ? [{ mode: 'event' as const, eventId, wasMarked: true }] : [])
  ];
  const yesText = ticked.length > 1 ? `YES · ${ticked.length} EVENTS` : 'YES';
  // Changing what is marked puts an open card or a look-up away first; an answer being saved is waited for.
  const pick = (m: Mode) => {
    if (m === mode || (busy && !retrying)) return;
    if (retrying) cancelLookup(); else if (review) cancelReview();
    say(null); showGate(null); setMode(m);
  };
  const undoKeys = flash?.undo?.filter((k) => log.some((x) => x.key === k && canUndo(x))) ?? [];
  const result = flash && <Result f={flash} onUndo={!undoing && undoKeys.length ? () => undoAll(undoKeys) : undefined} />;

  return (
    /* one screen, no page scrolling: the camera fills the left, everything else is on the right (stacked on phones).
       The participant's card opens over the camera, so YES / NO is always in view. */
    <div className="scan-app">
      <div className={`${panel} scan-cam`}>
        <div className="scan-view relative rounded-xl overflow-hidden bg-slate-950 border border-slate-800 flex items-center justify-center">
          {/* over the camera, so a message never squeezes the picture or moves the buttons */}
          <div className="scan-notes">
      {flash && !flash.typed && !review && result}
      {retrying && (
        <div className="scan-flash">
          <Note tone="warn" title="Retrying…">No connection. Still looking this participant up.</Note>
          <button type="button" onClick={cancelLookup} className="key-sm">Cancel</button>
        </div>
      )}
      {waiting.length > 0 && (
        <p className="scan-wait" role="status"><RefreshCw aria-hidden="true" /> Retrying: {waiting.length} scan{waiting.length === 1 ? '' : 's'} not saved on the server yet</p>
      )}
      {refused.map((s) => (
        <div key={s.key} className="scan-flash">
          <Note title={`Not saved: ${s.name} (${s.id})`}>{s.mode === 'entry' ? 'Gate entry' : eventTitle(s.eventId ?? '')}, {FEST_DAYS[s.day]}. {s.failed}</Note>
          <button type="button" onClick={() => { removePending(s.key); setPending(pendingScans(user.uid)); }} className="key-sm">Dismiss</button>
        </div>
      ))}
          </div>
          {gate && (
            <div key={gate.key} role={gate.ok ? 'status' : 'alert'} className={`scan-gate ${gate.ok ? 'is-ok' : 'is-no'}`}>
              {gate.ok ? <CircleCheck aria-hidden="true" /> : <CircleX aria-hidden="true" />}
              <b>{gate.title}</b>
              {gate.name && <strong>{gate.name}</strong>}
              <span>{gate.text}</span>
            </div>
          )}
          <video ref={videoRef} playsInline muted className={`absolute inset-0 w-full h-full object-cover ${camOn ? '' : 'hidden'}`} />
          <canvas ref={canvasRef} className="hidden" />
          {camOn ? (
            <>
              <div className="absolute inset-[18%] border-2 border-amber-400/80 rounded-xl pointer-events-none" />
              <span className="absolute left-0 right-0 top-[18%] h-0.5 bg-amber-400/70 animate-pulse pointer-events-none" />
            </>
          ) : (
            <p className="text-xs font-mono text-slate-500 px-6 text-center">Camera is off</p>
          )}
        </div>
        <button
          onClick={() => setCamOn((o) => !o)}
          className="w-full py-3.5 rounded-xl bg-gradient-to-r from-amber-400 via-yellow-300 to-amber-500 text-black text-xs font-black tracking-widest flex items-center justify-center gap-2"
        >
          {camOn ? <><CameraOff className="w-4 h-4" /> STOP CAMERA</> : <><Camera className="w-4 h-4" /> START SCANNING</>}
        </button>
        {camError && <Note>{camError}</Note>}
      {/* The participant on screen: details, booked events, then YES / NO. */}
      {review && (
        <div role="dialog" aria-label="Participant" className="scan-review rounded-2xl border border-amber-500/50 bg-slate-900 overflow-hidden">
          <div className="p-5 space-y-1">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[10px] font-mono tracking-widest text-slate-400">PARTICIPANT</p>
              {review.manual && <span className="px-2 py-0.5 rounded border border-amber-500/40 text-[10px] font-mono text-amber-300">TYPED ID</span>}
            </div>
            <p className="text-2xl font-black tracking-wide text-white">{review.name}</p>
            <p className="text-xs font-mono text-slate-300">{review.optimus_id} · {review.college}</p>
            {review.passes && <p className="scan-pass">{passLabel(review.passes) || 'No pass registered'}</p>}
          </div>

          <div className="scan-review-body px-5 py-4 space-y-3">
            <div className="flex items-center justify-between gap-3 rounded-xl bg-slate-950 border border-slate-800 px-4 py-2.5">
              <span className="text-xs font-mono text-slate-400">GATE · DAY {day + 1}</span>
              <span className={`text-[11px] font-mono font-bold tracking-widest ${atGate ? 'text-emerald-300' : 'text-amber-300'}`}>{atGate ? 'CHECKED IN' : 'NOT CHECKED IN'}</span>
            </div>

            <div className="rounded-xl bg-slate-950 border border-slate-800 overflow-hidden">
              <div className="flex items-center justify-between gap-3 px-4 py-2 border-b border-slate-800">
                <p className="text-[10px] font-mono tracking-widest text-slate-500">REGISTERED EVENTS</p>
                {tickable.length > 1 && <button type="button" className="scan-all" disabled={busy} onClick={() => setTicks(Object.fromEntries(tickable.map((e) => [e.event_id, !allTicked])))}>{allTicked ? 'Untick all' : 'Tick all'}</button>}
              </div>
              {review.events.length === 0 && <p className="px-4 py-3 text-sm text-slate-400">No events booked.</p>}
              <ul className="divide-y divide-slate-800/80">
                {review.events.map((e) => {
                  const here = e.event_id === eventId;
                  return (
                    <li key={e.event_id} className={here ? 'bg-amber-500/10' : ''}>
                      <label className={`scan-tick ${canTick(e) ? '' : 'is-off'}`}>
                        <input type="checkbox" checked={e.attended || isTicked(e)} disabled={busy || !canTick(e)}
                          onChange={(c) => setTicks({ ...ticks, [e.event_id]: c.target.checked })}
                          onKeyDown={(k) => { if (k.key === 'Enter' && !k.repeat) { k.preventDefault(); yesBtn.current?.click(); } }} />
                        <span className="min-w-0 flex-1">
                          <span className={`block text-sm font-bold truncate ${here ? 'text-amber-200' : 'text-slate-100'}`}>{e.title}{here && ' ← THIS EVENT'}</span>
                          <span className="block text-[10px] font-mono tracking-widest text-slate-500">{FEST_DAYS[e.day]}</span>
                        </span>
                        <span className={`shrink-0 text-[10px] font-mono font-bold tracking-widest ${e.attended ? 'text-emerald-300' : 'text-slate-400'}`}>{e.attended ? 'ATTENDED' : e.day !== day ? `OPENS ${FEST_DAYS[e.day]}`.toUpperCase() : 'BOOKED'}</span>
                      </label>
                    </li>
                  );
                })}
              </ul>
            </div>

            {!atGate && (ticked.length > 0 || !blocker) && (
              <Note tone="warn">Not checked in at the gate on this day. You can still mark them present; please send them to the gate desk.</Note>
            )}
            {blocker && !ticked.length && <Note>{blocker}</Note>}
            {already && !blocker && !ticked.length && <Note tone="info">Already marked present for this event.</Note>}
          </div>

          {flash && <div className="scan-foot-msg">{result}</div>}
          <div className="scan-foot grid grid-cols-2 gap-3">
            <button
              ref={yesBtn}
              onKeyDown={noRepeat}
              onClick={markAll}
              disabled={busy || !places.length}
              className="py-4 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-base font-black tracking-widest flex items-center justify-center gap-2 disabled:opacity-40"
            >
              <Check className="w-6 h-6 shrink-0" /> {yesText}
            </button>
            <button
              onClick={markNo}
              disabled={busy}
              className="py-4 rounded-2xl bg-rose-600 hover:bg-rose-500 text-white text-base font-black tracking-widest flex items-center justify-center gap-2 disabled:opacity-40"
            >
              <X className="w-6 h-6" /> NO
            </button>
          </div>
          <button ref={cancelBtn} onKeyDown={noRepeat} onClick={cancelReview} disabled={busy} className="w-full pb-4 text-[11px] font-mono tracking-widest text-slate-500 hover:text-white">CANCEL · SCAN SOMEONE ELSE</button>
        </div>
      )}
      </div>

      <div className="scan-side">
      <div className={`${panel} scan-who px-4 py-3 flex items-center justify-between gap-3`}>
        <div className="min-w-0">
          <p className="text-[10px] font-mono tracking-widest text-slate-500">{staff.role === 'scanner' ? 'ATTENDANCE ACCESS' : staff.role.toUpperCase()}</p>
          <p className="text-sm font-bold text-slate-100 truncate">{user.email}</p>
        </div>
        <ScanLine className="w-6 h-6 text-amber-400 shrink-0" />
      </div>

      <div className={`${panel} scan-mark p-4 space-y-3`}>
        <div>
          <span className={lbl}>WHAT ARE YOU MARKING</span>
          <div className="grid grid-cols-2 gap-2">
            <button onClick={() => pick('entry')} aria-pressed={mode === 'entry'} className={seg(mode === 'entry')}>GATE ENTRY</button>
            <button onClick={() => canEvents && pick('event')} aria-pressed={mode === 'event'} disabled={!canEvents} className={`${seg(mode === 'event')} disabled:opacity-40`}>EVENT</button>
          </div>
        </div>
        {mode === 'event' && (
          <div>
            <label htmlFor="scan-event" className={lbl}>EVENT</label>
            <Choose id="scan-event" label="Event" value={eventId} onChange={setEventId}
              options={eventOptions.map((id) => ({ value: id, label: `${eventTitle(id)} · ${FEST_DAYS[EVENT_SCHEDULE[id]?.day ?? 0]}` }))} />
          </div>
        )}
        <div className="scan-today" role="status">
          <span className="scan-today-label">MARKING FOR</span>
          <span className="scan-today-day">DAY {day + 1} · {FEST_DAYS[day]}</span>
        </div>
      </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!manual || busy || review) return;
            if (manual.length < 4) { say({ tone: 'bad', title: 'Not entered', text: `${PREFIX}${manual}: type all the digits of the ID.`, typed: true }); idBox.current?.select(); return; }
            lookup(PREFIX + manual, true); setManual('');
          }}
          className="scan-type min-w-0"
        >
          <div className="scan-type-t">
            <p className="text-sm font-bold text-white">No QR?</p>
            <p className="mt-1 text-xs text-slate-400 leading-relaxed">Type the last digits of the Cosmos ID and press Enter.</p>
          </div>
          <label className="scan-id">
            <Keyboard aria-hidden="true" />
            <span>{PREFIX}</span>
            <input
              ref={idBox}
              value={manual}
              onChange={(e) => setManual(digits(e.target.value))}
              placeholder="0000"
              inputMode="numeric"
              enterKeyHint="go"
              autoComplete="off"
              aria-label="Digits of the Cosmos ID after COS27-"
            />
          </label>
          <button type="submit" disabled={busy || !!review || !manual} className="key-sm"><CornerDownLeft aria-hidden="true" /> Enter</button>
          {flash?.typed && !review && result}
        </form>

      <div className={`${panel} scan-log ${shownLog.length ? '' : 'is-empty'}`}>
        <h2><span>History</span><span>{shownLog.filter((x) => x.outcome === 'present' || x.outcome === 'already').length} entered</span></h2>
        {shownLog.length === 0 ? <p>No one entered yet.</p> : (
          <ul>{shownLog.map((x) => (
            <li key={x.key}>
              <span title={x.name}>{x.id}</span>
              <div className="scan-log-r">
                {x.outcome === 'waiting' && <b>{x.undoing ? 'Undoing…' : 'Retrying…'}</b>}
                {x.outcome === 'refused' && <b className="is-bad">Not saved</b>}
                <time dateTime={new Date(x.key).toISOString()}>{clock.format(x.key).toUpperCase()}</time>
                {canUndo(x) && <button type="button" onClick={() => undo(x.key)} disabled={!!undoing} aria-label={`Undo ${x.name}, ${x.id}`} className="scan-undo"><Undo2 aria-hidden="true" /> Undo</button>}
              </div>
            </li>
          ))}</ul>
        )}
      </div>
      </div>
    </div>
  );
}

export default function ScanPage() {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [ready, setReady] = useState(!BACKEND_ENABLED);
  const [staff, setStaff] = useState<StaffInfo | null | undefined>(undefined);
  const [accessError, setAccessError] = useState('');   // the staff list could not be read (which is not a "no")

  useEffect(() => {
    document.title = "Scanner · COSMOS'27";
    document.getElementById('splash')?.remove();
    markEntered();   // later loads in this tab show the short loading cover
  }, []);
  useEffect(() => watchUser((u) => { setUser(u); setReady(true); }), []);
  // Keyed on the account: a token refresh (about hourly, or on reopening the tab) sends a fresh user object,
  // and re-checking then would close the scanner mid-shift (camera off, event, day and log lost).
  const uid = user?.uid;
  useEffect(() => {
    setStaff(undefined);
    setAccessError('');
    if (!uid) return;
    let stale = false;
    let retry = 0;
    const check = () => {
      withTimeout(fetchMyStaff()).then(
        (s) => { if (!stale) { setAccessError(''); setStaff(s); } },
        (e) => { if (!stale) { setAccessError(backendError(e)); retry = window.setTimeout(check, RETRY_MS); } }
      );
    };
    check();
    return () => { stale = true; clearTimeout(retry); };
  }, [uid]);

  let body: React.ReactNode;
  if (!BACKEND_ENABLED) {
    body = <p className="max-w-md mx-auto mt-16 text-sm text-slate-400 text-center">The scanner needs the Supabase backend (see README-SUPABASE.md).</p>;
  } else if (!ready) {
    body = <p className="text-center mt-16 text-sm font-mono text-slate-500">Checking sign-in…</p>;
  } else if (!user) {
    body = <SignIn />;
  } else if (staff === undefined) {
    body = accessError
      ? <div className="max-w-md mx-auto mt-16"><Note tone="warn" title="Retrying…">{accessError}</Note></div>
      : <p className="text-center mt-16 text-sm font-mono text-slate-500">Checking your access…</p>;
  } else if (!staff) {
    body = (
      <div className="max-w-md mx-auto mt-16 p-6 rounded-2xl bg-slate-900 border border-rose-500/40 space-y-2 text-sm text-slate-300">
        <h1 className="text-lg font-black tracking-wide uppercase text-slate-100">Not on the staff list</h1>
        <p><span className="font-mono">{user.email}</span> cannot scan. Ask an organiser to give your Cosmos ID attendance-portal access, or sign out and use another account.</p>
      </div>
    );
  } else {
    body = <Scanner user={user} staff={staff} />;
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 font-sans">
      <header className="border-b border-slate-800 bg-slate-950/90 sticky top-0 z-10">
        <div className="scan-top max-w-[82rem] mx-auto px-4 h-14 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <ScanLine className="w-5 h-5 text-amber-400" />
            <span className="font-black tracking-[0.2em] text-sm">COSMOS'27 <span className="text-amber-400">SCAN</span></span>
          </div>
          <div className="flex items-center gap-2">
            <a
              href={import.meta.env.BASE_URL}
              onClick={(e) => { e.preventDefault(); openSite(); }}
              className="key-sm key-blue"
            >
              <ArrowLeft aria-hidden="true" /> Site
            </a>
            {/* only for an account that cannot open the portal, so it can switch to another; staff sign out in My Pass */}
            {user && !staff && (staff === null || accessError) && (
              <button
                onClick={() => {
                  const n = pendingCount();
                  if (!n || confirm(`${n} scan(s) are not saved on the server yet. They stay on this phone and are sent the next time you sign in here. Sign out anyway?`)) signOutUser();
                }}
                className="key-sm"
              >
                <LogOut aria-hidden="true" /> Sign out
              </button>
            )}
          </div>
        </div>
      </header>
      <main className="scan-main px-4 py-6 pb-16">{body}</main>
    </div>
  );
}
