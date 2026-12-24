/* ------------------------------------------------------------------ *
 *  Scans that could not reach the server yet.
 *
 *  When the connection drops after YES or NO, the answer is kept here (in this browser's localStorage, so it
 *  survives a reload) and sent again until the server has it. Sending twice is harmless: the database keeps one
 *  mark per person, event and day. An answer the server refuses stays in the list with the reason until the
 *  coordinator dismisses it, so nothing disappears silently.
 * ------------------------------------------------------------------ */
export type PendingScan = {
  key: string;
  uid: string;              // the staff account that scanned: only that account sends it
  code: string;             // the whole QR, or the typed Cosmos ID
  id: string;
  name: string;
  mode: 'entry' | 'event';
  eventId: string | null;
  day: number;
  present: boolean;         // YES or NO
  wasMarked: boolean;       // already marked before this scan, so there is nothing of ours to undo
  failed?: string;          // the server refused it: why
};

const STORE = 'optimus27.pendingScans';
let memory: PendingScan[] = [];   // used when the browser blocks storage

const readAll = (): PendingScan[] => {
  try { const v = localStorage.getItem(STORE); return v ? (JSON.parse(v) as PendingScan[]) : memory; } catch { return memory; }
};
const writeAll = (rows: PendingScan[]) => {
  memory = rows;
  try { localStorage.setItem(STORE, JSON.stringify(rows)); } catch { /* storage blocked: kept in memory */ }
};

/** One person at one place on one day: a newer answer replaces an older one that is still waiting. */
export const slotOf = (s: Pick<PendingScan, 'id' | 'mode' | 'eventId' | 'day'>) => `${s.id}|${s.mode}|${s.eventId ?? ''}|${s.day}`;

export const pendingScans = (uid: string) => readAll().filter((s) => s.uid === uid);
export const pendingCount = () => readAll().filter((s) => !s.failed).length;

export const addPending = (s: Omit<PendingScan, 'key'>) => {
  const row = { ...s, key: `${Date.now()}-${Math.random().toString(36).slice(2)}` };
  writeAll([...readAll().filter((x) => !(x.uid === s.uid && slotOf(x) === slotOf(s))), row]);
};
// By key, so a reply to an older answer never removes the newer one that replaced it.
export const removePending = (key: string) => writeAll(readAll().filter((s) => s.key !== key));
export const failPending = (key: string, why: string) => writeAll(readAll().map((s) => (s.key === key ? { ...s, failed: why } : s)));

type Failure = { code?: string; message?: string; status?: number };

/** The request did not get through (offline, timed out, server unreachable), as opposed to being refused. */
export const isNetworkError = (e: unknown): boolean => {
  const err = (e ?? {}) as Failure;
  // PGRST000-003, 08xxx, 53xxx, 57xxx: the database is unreachable, overloaded or restarting
  if (err.code) return /^(PGRST00[0-3]|08|53|57)/.test(err.code);
  return (err.status ?? 0) >= 500
    || /failed to fetch|load failed|network|timed out|timeout|dynamically imported module|importing a module|<html|bad gateway|unavailable/i.test(err.message ?? '');
};

/** The sign-in lapsed while offline. It renews itself once the connection is back, so a scan waits for it. */
export const isSignInError = (e: unknown): boolean => /^(42501|PGRST30\d)$/.test(((e ?? {}) as Failure).code ?? '');

/** Gives up waiting on a hanging connection, so it is retried instead of leaving the scanner stuck. */
export const withTimeout = <T>(p: Promise<T>, ms = 12000): Promise<T> =>
  new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error('The request timed out')), ms);
    p.then((v) => { clearTimeout(t); resolve(v); }, (e) => { clearTimeout(t); reject(e); });
  });

type Reply = { status: string; attendance_id?: string | null };

/** Sends the waiting answers in order. Stops at the first one that still cannot get through. */
export const sendPending = async (
  uid: string,
  send: (s: PendingScan) => Promise<Reply>,
  explain: (e: unknown) => string,
  onSent: (s: PendingScan, r: Reply | null, why?: string) => void
): Promise<void> => {
  // still waiting, and not replaced by a newer answer (an undo, for example) in the meantime
  const current = (key: string) => pendingScans(uid).some((x) => x.key === key && !x.failed);
  for (const s of pendingScans(uid)) {
    if (!current(s.key)) continue;
    try {
      const r = await withTimeout(send(s));
      if (!current(s.key)) continue;
      if (s.present && r.status !== 'marked' && r.status !== 'already') {
        const why = r.status === 'no-gate-entry' ? 'Not checked in at the gate yet.' : r.status === 'wrong-day' ? 'This event is on another day.' : 'Not registered for this event.';
        failPending(s.key, why);
        onSent(s, null, why);
      } else {
        removePending(s.key);
        onSent(s, r);
      }
    } catch (e) {
      if (isNetworkError(e) || isSignInError(e)) return;
      if (!current(s.key)) continue;
      failPending(s.key, explain(e));
      onSent(s, null, explain(e));
    }
  }
};
