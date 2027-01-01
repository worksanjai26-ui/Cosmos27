/* ------------------------------------------------------------------ *
 *  Which event is what kind, which day it runs on, and what each pass
 *  lets a person book. supabase/schema.sql seeds the same table, and the
 *  server re-checks every booking against it, so keep the two in step.
 *
 *  Days follow the published timetable (Timeline section): change them
 *  here AND in the `events` insert at the top of supabase/schema.sql.
 * ------------------------------------------------------------------ */

export type EventKind = 'hackathon' | 'presentation' | 'workshop' | 'nontech';

export const KIND_LABEL: Record<EventKind, string> = {
  hackathon: 'Hackathon',
  presentation: 'Presentation',
  workshop: 'Workshop',
  nontech: 'Non-technical'
};

// day: 0 = Feb 11, 1 = Feb 12. The hackathon starts on day 0 and is checked in once, at the start.
export const EVENT_SCHEDULE: Record<string, { kind: EventKind; day: 0 | 1 }> = {
  hackathon: { kind: 'hackathon', day: 0 },
  paper: { kind: 'presentation', day: 0 },
  project: { kind: 'presentation', day: 1 },
  poster: { kind: 'presentation', day: 1 },
  'presentation-4': { kind: 'presentation', day: 0 },
  'workshop-core': { kind: 'workshop', day: 0 },
  'workshop-track-2': { kind: 'workshop', day: 1 },
  photography: { kind: 'nontech', day: 0 },
  'quiz-fun': { kind: 'nontech', day: 0 },
  gaming: { kind: 'nontech', day: 1 }
};

/** KPR's own students may not take the hackathon pass. "KPR …", "K.P.R. …", "KPRIET" and "KPRCAS" count, other names that only
    begin alike ("KPRIT College") do not. public.is_kpr in supabase/schema.sql is the same rule; change both together. */
export const isKpr = (college: string) => /(^|[^A-Z0-9])(KPR|K P R|KPRIET|KPRCAS)([^A-Z0-9]|$)/.test(college.toUpperCase().replace(/\./g, ' ').replace(/\s+/g, ' ').replace(/K P R IET/g, 'KPRIET'));

// How many events of each kind a booked pass allows. Exclusive takes every non-hackathon event;
// the hackathon pass is the hackathon only.
export const PASS_QUOTA: Record<'oneday' | 'twoday', Record<'presentation' | 'workshop' | 'nontech', number>> = {
  oneday: { presentation: 1, workshop: 1, nontech: 1 },
  twoday: { presentation: 2, workshop: 2, nontech: 2 }
};

/* What a pass costs, before GST. The passes show this price ("+ 18% GST"); people pay the final one: GST added, then rounded up to a whole
   rupee for each person (a team pays that times its members). supabase/schema.sql works the amount out the same way
   (v_gst and v_price in submit_registration), so change both together. With GST_PERCENT = 0 no GST is mentioned. */
export const GST_PERCENT = 18;
export const PASS_BASE = { hackathon: 499, exclusive: 499, twoday: 399, oneday: 299 } as const;
export const finalPrice = (pass: keyof typeof PASS_BASE) => Math.ceil((PASS_BASE[pass] * (100 + GST_PERCENT)) / 100);

/* Who the payment QR pays (PaymentStep.tsx). This is a personal account, for testing: money paid to the college by mistake
   would not come back. To collect into the college's account, use this line instead:
   { upi: 'kprcharities.62765784@hdfcbank', name: 'K P R CHARITIES', mc: '8299' }
   mc is the business category. Without one, phones get steps to save the QR and pay instead of the payment app buttons. */
export const PAYEE: { upi: string; name: string; mc?: string } = { upi: 'sharvan1845-2@okaxis', name: 'Sharvan M' };
export type PaymentState = 'pending' | 'verified' | 'rejected';   // absent: booked without payment details

const PASS_NAME: Record<string, string> = {
  hackathon: 'Hackathon Pass', exclusive: 'Exclusive Pass', twoday: 'Two-Day Pass', oneday: 'One-Day Pass'
};
/** The pass type as people read it, for example "One-Day Pass (Feb 11)"; two passes are joined with "+". */
export const passLabel = (passes: { pass: string; day: number | null; payment?: PaymentState }[]): string =>
  passes.map((p) => (PASS_NAME[p.pass] ?? p.pass) + (p.pass === 'oneday' && p.day != null ? ` (Feb ${11 + p.day})` : '') + (p.payment === 'rejected' ? ' (payment rejected)' : '')).join(' + ');

export type Booking = { eventId: string; day: number; attended: boolean };
export type MyPassData = {
  events: Booking[];
  entryDays: number[];          // days on which the gate scan was recorded
  passes: { pass: string; day: number | null; teamName: string | null; payment?: PaymentState; paymentNote?: string | null }[];
};
