import React, { useState, useEffect, useRef, useCallback } from 'react';
import { ScanLine, ArrowLeft, LogOut, Camera, CameraOff, Check, X, Keyboard, CircleCheck, CircleX, CornerDownLeft } from 'lucide-react';
import {
  BACKEND_ENABLED, AuthUser, StaffInfo, Lookup, watchUser, signInWithGoogle, signOutUser, backendError,
  fetchMyStaff, lookupParticipant, markPresent, markAbsent
} from './backend';
import { Note } from './Note';
import { openSite, markEntered, markStaffView } from './siteSwitch';
import { EVENT_SCHEDULE } from './schedule';
import { HEROES, FEST_DAYS } from './App';

/* ------------------------------------------------------------------ *
 *  /#scan — the coordinators' attendance screen.
 *
 *  Scan (or type) a participant's QR and the screen shows who they are and the events they
 *  booked. The coordinator then decides with one tap: YES, present, or NO, absent.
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
type Outcome = 'present' | 'already' | 'absent';
type Logged = { id: string; what: string; at: number };   // what: 'gate' or the event's id, with the day
// typed: the answer to a typed ID is shown under the ID box, the answer to a scan over the camera
type Flash = { tone: 'ok' | 'warn' | 'bad'; title: string; text: string; typed?: boolean };
const clock = new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', hour: 'numeric', minute: '2-digit', hour12: true });
const PREFIX = 'COS27-';
/** Only the digits after COS27- (the whole ID may also be typed or pasted). */
const digits = (v: string) => v.replace(/^.*-/, '').replace(/\D/g, '').slice(0, 5);

function Result({ f }: { f: Flash }) {
  const Icon = f.tone === 'bad' ? CircleX : CircleCheck;
  return (
    <div role={f.tone === 'bad' ? 'alert' : 'status'} className={`scan-result is-${f.tone}`}>
      <Icon aria-hidden="true" />
      <div><b>{f.title}</b><span>{f.text}</span></div>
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

const whatOf = (c: { mode: Mode; eventId: string; day: number }) => `${c.mode === 'entry' ? 'gate' : c.eventId}:${c.day}`;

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
  // who was entered in this browser tab (kept through a refresh)
  const logKey = `cosmos27.scanlog.${user.uid}`;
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
    const click = (e: MouseEvent) => { if (e.detail && !busyElsewhere()) focus(); };   // detail 0 = pressed from the keyboard: leave Tab users where they are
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

  const say = (f: Flash | null) => {
    clearTimeout(flashTimer.current);
    setFlash(f);
    if (f) flashTimer.current = window.setTimeout(() => setFlash(null), 8000);
  };

  // Step one: look the QR (or typed ID) up. Nothing is recorded yet.
  const lookup = useCallback(async (code: string, typed = false) => {
    if (hold.current) return;
    hold.current = true;
    setBusy(true);
    say(null);
    try {
      setReview(await lookupParticipant(code));
      navigator.vibrate?.(40);
    } catch (e) {
      hold.current = false;
      say({ tone: 'bad', title: 'Not entered', text: `${typed ? `${code}: ` : ''}${backendError(e)}`, typed });
      navigator.vibrate?.([120, 60, 120]);
    } finally {
      setBusy(false);
    }
  }, []);

  const done = (person: Lookup, outcome: Outcome, f: Flash) => {
    const id = person.optimus_id, what = whatOf(cfg.current);
    // the history holds who is entered: marking someone absent takes them out again
    if (outcome !== 'already') setLog((l) => {
      const rest = l.filter((x) => !(x.id === id && x.what === what));
      return outcome === 'present' ? [{ id, what, at: Date.now() }, ...rest].slice(0, 500) : rest;
    });
    lastSeen.current.at = performance.now();   // the same QR is still in front of the camera: do not reopen it
    setReview(null);
    hold.current = false;
    say({ ...f, typed: person.manual });
  };

  const answer = async (present: boolean) => {
    if (!review || busy) return;
    const { mode: m, eventId: ev, day: d } = cfg.current;
    setBusy(true);
    try {
      if (present) {
        const r = await markPresent(review.optimus_id, m, m === 'event' ? ev : null, d, !review.manual);
        if (r.status === 'marked') {
          navigator.vibrate?.(60);
          done(review, 'present', {
            tone: r.warnings?.includes('no-gate-entry') ? 'warn' : 'ok',
            title: 'Entered',
            text: `${review.optimus_id} · ${review.name}${r.warnings?.includes('no-gate-entry') ? '. Not checked in at the gate on this day, please send them to the gate desk.' : ''}`
          });
        } else if (r.status === 'already') {
          done(review, 'already', { tone: 'warn', title: 'Already entered', text: `${review.optimus_id} · ${review.name} was entered before.` });
        } else {
          setBusy(false);
          say({ tone: 'bad', title: 'Not entered', typed: review.manual, text: r.status === 'no-gate-entry' ? 'Not checked in at the gate yet.' : r.status === 'wrong-day' ? 'This event is on another day.' : 'Not registered for this event.' });
          return;
        }
      } else {
        await markAbsent(review.optimus_id, m, m === 'event' ? ev : null, d);
        done(review, 'absent', { tone: 'bad', title: 'Not entered', text: `${review.optimus_id} · ${review.name} is marked absent.` });
      }
    } catch (e) {
      say({ tone: 'bad', title: 'Not entered', text: backendError(e), typed: review.manual });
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

  const shownLog = log.filter((x) => x.what === whatOf({ mode, eventId, day }));   // the gate, or the event being marked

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
      {flash && (!flash.typed || review) && <Result f={flash} />}
        <div className="scan-view relative rounded-xl overflow-hidden bg-slate-950 border border-slate-800 flex items-center justify-center">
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
              ref={yesBtn}
              onKeyDown={noRepeat}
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
          {flash?.typed && !review && <Result f={flash} />}
        </form>

      <div className={`${panel} scan-log ${shownLog.length ? '' : 'is-empty'}`}>
        <h2><span>History</span><span>{shownLog.length} entered</span></h2>
        {shownLog.length === 0 ? <p>No one entered yet.</p> : (
          <ul>{shownLog.map((x) => <li key={x.id}><span>{x.id}</span><time dateTime={new Date(x.at).toISOString()}>{clock.format(x.at).toUpperCase()}</time></li>)}</ul>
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
    if (!uid) return;
    let stale = false;
    fetchMyStaff().then((s) => { if (!stale) setStaff(s); }, () => { if (!stale) setStaff(null); });
    return () => { stale = true; };
  }, [uid]);

  let body: React.ReactNode;
  if (!BACKEND_ENABLED) {
    body = <p className="max-w-md mx-auto mt-16 text-sm text-slate-400 text-center">The scanner needs the Supabase backend (see README-SUPABASE.md).</p>;
  } else if (!ready) {
    body = <p className="text-center mt-16 text-sm font-mono text-slate-500">Checking sign-in…</p>;
  } else if (!user) {
    body = <SignIn />;
  } else if (staff === undefined) {
    body = <p className="text-center mt-16 text-sm font-mono text-slate-500">Checking your access…</p>;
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
              <button onClick={() => signOutUser()} className="key-sm">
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
