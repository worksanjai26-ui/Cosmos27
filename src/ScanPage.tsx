import React, { useState, useEffect, useRef, useCallback } from 'react';
import { ScanLine, ArrowLeft, LogOut, Camera, CameraOff, Check, X, Keyboard, CircleCheck, CircleX, Undo2, RefreshCw } from 'lucide-react';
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
// One answer given in this session. `mark` is the saved attendance row, when it is ours to undo.
type Logged = {
  key: number; name: string; id: string; mode: Mode; eventId: string | null; day: number;
  outcome: Outcome; mark?: string; present: boolean; wasMarked: boolean; undoing?: boolean;
};
type Flash = { tone: 'ok' | 'warn' | 'bad'; text: string; undo?: number };   // undo: the key of the log row
const OUTCOME: Record<Outcome, { text: string; color: string }> = {
  present: { text: 'PRESENT', color: 'text-emerald-300' },
  already: { text: 'ALREADY', color: 'text-amber-300' },
  absent: { text: 'ABSENT', color: 'text-rose-300' },
  waiting: { text: 'RETRYING', color: 'text-amber-300' },
  undone: { text: 'UNDONE', color: 'text-slate-400' },
  refused: { text: 'NOT SAVED', color: 'text-rose-300' }
};
const canUndo = (x: Logged) => x.present && !x.undoing && ((x.outcome === 'present' && !!x.mark) || x.outcome === 'waiting');
const RETRY_MS = 4000;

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
  const [flash, setFlash] = useState<Flash | null>(null);
  const [log, setLog] = useState<Logged[]>([]);
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const cfg = useRef({ mode, eventId, day });
  cfg.current = { mode, eventId, day };
  const hold = useRef(false);   // true while a lookup is running or a participant is on screen
  const lastSeen = useRef({ code: '', at: 0 });
  const counter = useRef(0);
  const flashTimer = useRef(0);
  const scanned = useRef('');          // the QR (or typed ID) of the participant on screen, sent again with YES
  const attempt = useRef(0);           // changes when a look-up is cancelled, which stops its retries
  const [retrying, setRetrying] = useState(false);   // the look-up cannot get through and is trying again
  const [pending, setPending] = useState<PendingScan[]>(() => pendingScans(user.uid));

  const say = (f: Flash | null) => {
    clearTimeout(flashTimer.current);
    setFlash(f);
    if (f) flashTimer.current = window.setTimeout(() => setFlash(null), f.undo ? 10000 : 4500);
  };

  // Step one: look the QR (or typed ID) up. Nothing is recorded yet. With no connection it keeps trying.
  const lookup = useCallback(async (code: string) => {
    if (hold.current) return;
    hold.current = true;
    const mine = ++attempt.current;
    setBusy(true);
    say(null);
    while (mine === attempt.current) {
      try {
        const found = await withTimeout(lookupParticipant(code));
        if (mine !== attempt.current) return;
        scanned.current = code;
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
        say({ tone: 'bad', text: backendError(e) });
        navigator.vibrate?.([120, 60, 120]);
        break;
      }
    }
    if (mine === attempt.current) { setRetrying(false); setBusy(false); }
  }, []);
  const cancelLookup = () => { attempt.current++; hold.current = false; setRetrying(false); setBusy(false); };
  useEffect(() => () => { attempt.current++; clearTimeout(flashTimer.current); }, []);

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
      setPending(pendingScans(user.uid));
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
  const undo = async (key: number) => {
    const x = log.find((l) => l.key === key);
    if (!x || !canUndo(x) || undoing) return;
    const change = (outcome: Outcome) => setLog((l) => l.map((y) => (y.key === key ? { ...y, outcome, mark: undefined } : y)));
    const takeBackLater = () => {
      queue({ code: x.id, id: x.id, name: x.name, mode: x.mode, eventId: x.eventId, day: x.day, present: false, wasMarked: false });
      setLog((l) => l.map((y) => (y.key === key ? { ...y, outcome: 'waiting', mark: undefined, undoing: true } : y)));
      say({ tone: 'warn', text: `No connection. Undoing ${x.name} is saved on this phone. Retrying…` });
    };
    if (x.outcome === 'waiting') {
      const mine = pendingScans(user.uid).find((s) => slotOf(s) === slotOf(x));
      if (!mine || !mine.present) return;   // just sent, or already being undone
      if (x.wasMarked) {                    // the earlier mark stays: only this answer is dropped
        removePending(mine.key); setPending(pendingScans(user.uid)); change('undone');
      } else takeBackLater();               // it may have reached the server without us hearing back
      return;
    }
    setUndoing(key);
    try {
      await withTimeout(undoScan(x.mark!));
      change('undone');
      say({ tone: 'warn', text: `${x.name}: undone. Not marked present.` });
    } catch (e) {
      if (isNetworkError(e) || isSignInError(e)) takeBackLater();
      else say({ tone: 'bad', text: backendError(e) });
    } finally {
      setUndoing(0);
    }
  };

  const done = (person: Lookup, outcome: Outcome, f: Flash, extra: { present: boolean; wasMarked?: boolean; mark?: string }) => {
    const { mode: m, eventId: ev, day: d } = cfg.current;
    const row: Logged = {
      key: ++counter.current, name: person.name, id: person.optimus_id, mode: m, eventId: m === 'event' ? ev : null, day: d,
      outcome, present: extra.present, wasMarked: !!extra.wasMarked, mark: extra.mark
    };
    // the newest answer about this person here is the one that can be undone
    setLog((l) => [row, ...l.map((x) => (slotOf(x) === slotOf(row) ? { ...x, mark: undefined, outcome: x.outcome === 'waiting' ? 'undone' as const : x.outcome } : x))]);
    if (canUndo(row)) f = { ...f, undo: row.key };
    lastSeen.current.at = performance.now();   // the same QR is still in front of the camera: do not reopen it
    setReview(null);
    hold.current = false;
    say(f);
  };

  const answer = async (present: boolean) => {
    if (!review || busy) return;
    const { mode: m, eventId: ev, day: d } = cfg.current;
    setBusy(true);
    const pass = review.passes?.length ? ` ${passLabel(review.passes)}.` : '';
    try {
      if (present) {
        const r = await withTimeout(markPresent(scanned.current, m, m === 'event' ? ev : null, d));
        if (r.status === 'marked') {
          navigator.vibrate?.(60);
          done(review, 'present', {
            tone: r.warnings?.includes('no-gate-entry') ? 'warn' : 'ok',
            text: r.warnings?.includes('no-gate-entry')
              ? `${review.name}: present.${pass} Not checked in at the gate on this day, please send them to the gate desk.`
              : `${review.name}: marked present.${pass}`
          }, { present: true, mark: r.attendance_id ?? undefined });
        } else if (r.status === 'already') {
          done(review, 'already', { tone: 'warn', text: `${review.name} was already marked present.` }, { present: true, wasMarked: true });
        } else {
          setBusy(false);
          say({ tone: 'bad', text: r.status === 'no-gate-entry' ? 'Not checked in at the gate yet.' : r.status === 'wrong-day' ? 'This event is on another day.' : 'Not registered for this event.' });
          return;
        }
      } else {
        await withTimeout(markAbsent(review.optimus_id, m, m === 'event' ? ev : null, d));
        done(review, 'absent', { tone: 'warn', text: `${review.name}: marked absent.` }, { present: false });
      }
    } catch (e) {
      if (isNetworkError(e) || isSignInError(e)) {
        // kept on this phone and sent again until it is saved, so the queue at the desk can move on
        queue({ code: scanned.current, id: review.optimus_id, name: review.name, mode: m, eventId: m === 'event' ? ev : null, day: d, present, wasMarked: already });
        done(review, 'waiting', { tone: 'warn', text: `No connection. ${review.name}: ${present ? 'present' : 'absent'} is saved on this phone. Retrying…` }, { present, wasMarked: already });
      } else say({ tone: 'bad', text: backendError(e) });
    } finally {
      setBusy(false);
    }
  };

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
            if (q?.data && !(q.data === lastSeen.current.code && now - lastSeen.current.at < 5000)) {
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

  // What the coordinator needs to know before pressing YES.
  const booked = review?.events.find((e) => e.event_id === eventId);
  const atGate = !!review?.entry_days.includes(day);
  let blocker = '';
  if (review && mode === 'event') {
    if (!booked) blocker = 'Not registered for this event.';
    else if (booked.day !== day) blocker = `This event is on ${FEST_DAYS[booked.day]}, not ${FEST_DAYS[day]}.`;
  }
  const already = review ? (mode === 'entry' ? atGate : !!booked?.attended) : false;


  return (
    /* one screen, no page scrolling: the camera fills the left, everything else is on the right (stacked on phones).
       The participant's card opens over the camera, so YES / NO is always in view. */
    <div className="scan-app">
      <div className={`${panel} scan-cam`}>
        <div className="scan-view relative rounded-xl overflow-hidden bg-slate-950 border border-slate-800 flex items-center justify-center">
          {/* over the camera, so a message never squeezes the picture or moves the buttons */}
          <div className="scan-notes">
      {flash && (
        <div className="scan-flash">
          <Note tone={flash.tone}>{flash.text}</Note>
          {!!flash.undo && log.some((x) => x.key === flash.undo && canUndo(x)) && (
            <button type="button" onClick={() => undo(flash.undo!)} disabled={!!undoing} className="key-sm"><Undo2 aria-hidden="true" /> Undo</button>
          )}
        </div>
      )}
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

          <div className="scan-review-body px-5 pb-4 space-y-3">
            <div className="flex items-center justify-between gap-3 rounded-xl bg-slate-950 border border-slate-800 px-4 py-2.5">
              <span className="text-xs font-mono text-slate-400">GATE · DAY {day + 1}</span>
              <span className={`text-[11px] font-mono font-bold tracking-widest ${atGate ? 'text-emerald-300' : 'text-amber-300'}`}>{atGate ? 'CHECKED IN' : 'NOT CHECKED IN'}</span>
            </div>

            <div className="rounded-xl bg-slate-950 border border-slate-800 overflow-hidden">
              <p className="px-4 py-2 text-[10px] font-mono tracking-widest text-slate-500 border-b border-slate-800">REGISTERED EVENTS</p>
              {review.events.length === 0 && <p className="px-4 py-3 text-sm text-slate-400">No events booked.</p>}
              <ul className="divide-y divide-slate-800/80">
                {review.events.map((e) => {
                  const here = mode === 'event' && e.event_id === eventId;
                  return (
                    <li key={e.event_id} className={`flex items-center justify-between gap-3 px-4 py-2.5 ${here ? 'bg-amber-500/10' : ''}`}>
                      <span className="min-w-0">
                        <span className={`block text-sm font-bold truncate ${here ? 'text-amber-200' : 'text-slate-100'}`}>{e.title}{here && ' ← THIS EVENT'}</span>
                        <span className="block text-[10px] font-mono tracking-widest text-slate-500">{FEST_DAYS[e.day]}</span>
                      </span>
                      <span className={`shrink-0 text-[10px] font-mono font-bold tracking-widest ${e.attended ? 'text-emerald-300' : 'text-slate-400'}`}>{e.attended ? 'ATTENDED' : 'BOOKED'}</span>
                    </li>
                  );
                })}
              </ul>
            </div>

            {mode === 'event' && !blocker && !atGate && (
              <Note tone="warn">Not checked in at the gate on this day. You can still mark them present; please send them to the gate desk.</Note>
            )}
            {blocker && <Note>{blocker}</Note>}
            {already && !blocker && <Note tone="info">Already marked present for this {mode === 'entry' ? 'day' : 'event'}.</Note>}
          </div>

          <div className="grid grid-cols-2 gap-3 p-5 pt-0">
            <button
              onClick={() => answer(true)}
              disabled={busy || !!blocker}
              className="py-4 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-base font-black tracking-widest flex items-center justify-center gap-2 disabled:opacity-40"
            >
              <Check className="w-6 h-6" /> YES
            </button>
            <button
              onClick={() => answer(false)}
              disabled={busy}
              className="py-4 rounded-2xl bg-rose-600 hover:bg-rose-500 text-white text-base font-black tracking-widest flex items-center justify-center gap-2 disabled:opacity-40"
            >
              <X className="w-6 h-6" /> NO
            </button>
          </div>
          <button onClick={cancelReview} disabled={busy} className="w-full pb-4 text-[11px] font-mono tracking-widest text-slate-500 hover:text-white">CANCEL · SCAN SOMEONE ELSE</button>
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
            <button onClick={() => setMode('entry')} aria-pressed={mode === 'entry'} className={seg(mode === 'entry')}>GATE ENTRY</button>
            <button onClick={() => canEvents && setMode('event')} aria-pressed={mode === 'event'} disabled={!canEvents} className={`${seg(mode === 'event')} disabled:opacity-40`}>EVENT</button>
          </div>
        </div>
        {mode === 'event' && (
          <div>
            <label htmlFor="scan-event" className={lbl}>EVENT</label>
            <select
              id="scan-event"
              value={eventId}
              onChange={(e) => setEventId(e.target.value)}
              className="w-full px-3 py-3 rounded-xl bg-slate-950 border border-slate-800 text-slate-200 text-sm focus:outline-none focus:border-slate-500"
            >
              {eventOptions.map((id) => <option key={id} value={id}>{eventTitle(id)} · {FEST_DAYS[EVENT_SCHEDULE[id]?.day ?? 0]}</option>)}
            </select>
          </div>
        )}
        <div className="scan-today" role="status">
          <span className="scan-today-label">MARKING FOR</span>
          <span className="scan-today-day">DAY {day + 1} · {FEST_DAYS[day]}</span>
        </div>
      </div>

        <form
          onSubmit={(e) => { e.preventDefault(); const id = manual.trim().toUpperCase(); if (id) { lookup(id); setManual(''); } }}
          className="scan-type min-w-0"
        >
          <div className="scan-type-t">
            <p className="text-sm font-bold text-white">No QR?</p>
            <p className="mt-1 text-xs text-slate-400 leading-relaxed">Type the participant's Cosmos ID and find them.</p>
          </div>
          <div className="relative">
            <Keyboard className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={manual}
              onChange={(e) => setManual(e.target.value.toUpperCase())}
              placeholder="COS27-0000"
              autoCapitalize="characters"
              spellCheck={false}
              aria-label="Cosmos ID, if the QR cannot be scanned"
              className="w-full pl-9 pr-3 py-3 rounded-xl bg-slate-950 border border-slate-800 text-slate-200 text-sm font-mono focus:outline-none focus:border-slate-500"
            />
          </div>
          <button type="submit" disabled={busy || !!review} className="key-sm">Find participant</button>
        </form>

      {log.length > 0 && (
        <div className={`${panel} scan-log`}>
          <p className="px-4 py-2.5 bg-slate-900 border-b border-slate-800 text-[10px] font-mono tracking-widest text-slate-400">THIS SESSION</p>
          <ul className="divide-y divide-slate-800/80">
            {log.map((x) => (
              <li key={x.key} className="flex items-center justify-between gap-3 px-4 py-2 text-xs">
                <span className="min-w-0 truncate text-slate-200">{x.name} <span className="font-mono text-slate-500">{x.id}</span></span>
                <span className="shrink-0 inline-flex items-center gap-2">
                  <span className={`inline-flex items-center gap-1 font-mono font-bold tracking-widest ${OUTCOME[x.outcome].color}`}>
                    {x.outcome === 'waiting' ? <RefreshCw className="w-3.5 h-3.5" /> : x.outcome === 'present' || x.outcome === 'already' ? <CircleCheck className="w-3.5 h-3.5" /> : <CircleX className="w-3.5 h-3.5" />}
                    {x.mode === 'entry' ? 'GATE' : 'EVENT'} · {OUTCOME[x.outcome].text}
                  </span>
                  {canUndo(x) && (
                    <button type="button" onClick={() => undo(x.key)} disabled={!!undoing} aria-label={`Undo ${x.name}`} className="scan-undo"><Undo2 aria-hidden="true" /> Undo</button>
                  )}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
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
            {user && (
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
