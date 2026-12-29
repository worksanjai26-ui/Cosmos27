/* Admin panel, Payments: every registration with what the participant entered about the payment (UPI reference number, name on
   the account, screenshot). Compare them with the bank's own record, then approve or reject. A rejected pass stops working.
   Approving also e-mails everyone on the registration their pass, events and QR. */
import { useEffect, useState } from 'react';
import { Check, Image as ImageIcon, Mail, RotateCcw, Search, X } from 'lucide-react';
import { adminListPayments, adminPaymentShot, adminReviewPayment, adminSendConfirmation, backendError, type PaymentRow } from './backend';
import { tell } from './formKit';
import { Choose } from './Choose';
import { Note } from './Note';
import { passLabel, type PaymentState } from './schedule';

type Filter = 'all' | PaymentRow['status'];
export const PAY_LABEL: Record<PaymentRow['status'], string> = { pending: 'To check', verified: 'Approved', rejected: 'Rejected', none: 'No payment details' };
const TONE: Record<PaymentRow['status'], string> = {
  pending: 'text-amber-300 border-amber-400/50', verified: 'text-emerald-300 border-emerald-400/50', rejected: 'text-rose-300 border-rose-400/50', none: 'text-slate-400 border-slate-600'
};
const inr = (n: number) => '₹' + n.toLocaleString('en-IN');
const key = 'inline-flex items-center justify-center gap-1.5 min-h-[38px] px-4 rounded-lg text-xs font-bold disabled:opacity-50';

function PaymentCard({ r, onChanged }: { r: PaymentRow; onChanged: () => void }) {
  const [shot, setShot] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [why, setWhy] = useState<string | null>(null);   // null: not rejecting; otherwise the reason being typed
  const [bad, setBad] = useState(false);
  const view = () => {
    if (shot) { setShot(null); return; }
    setBusy(true);
    adminPaymentShot(r.id).then((s) => { if (s) setShot(s); else tell({ ok: false, text: 'There is no screenshot for this payment.' }); }, (e) => tell({ ok: false, text: backendError(e) })).finally(() => setBusy(false));
  };
  // the text of the message after an e-mail; `lead` says what else was done
  const email = async (lead: string, again = false) => {
    const { sent, failed, error } = await adminSendConfirmation(r.id, again);
    const to = sent.length === 1 ? sent[0] : `${sent.length} people`;
    if (error || failed.length) tell({ ok: false, text: `${lead}${sent.length ? `Email sent to ${to}. ` : ''}${failed.length ? `Not sent to ${failed.join(', ')}. ` : 'The email was not sent. '}${error ?? 'Press Send email to try again.'}` });
    else tell({ ok: true, text: `${lead}${sent.length ? `Email sent to ${to}.` : 'Everyone has already been emailed.'}` });
    onChanged();
  };
  const decide = (status: PaymentState, note = '') => {
    setBusy(true);
    adminReviewPayment(r.id, status, note).then(
      () => {
        setWhy(null);
        if (status === 'verified') return email(`${r.name}: payment approved. `);
        tell({ ok: true, text: `${r.name}: payment rejected.` });
        onChanged();
      },
      (e) => tell({ ok: false, text: backendError(e) })
    ).finally(() => setBusy(false));
  };
  return (
    <li className="p-4 rounded-xl bg-slate-900 border border-slate-800 space-y-3">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-bold">{r.name} <span className="font-mono text-xs text-slate-400">{r.optimus_id}</span></p>
          <p className="text-xs text-slate-400">{passLabel([r])}{r.team_name && ` · ${r.team_name}`} · {r.phone} · {r.college}</p>
        </div>
        <div className="text-right">
          <p className="text-xl font-black">{inr(r.amount)}</p>
          <span className={`inline-block mt-1 px-2 py-0.5 rounded border text-[11px] font-bold ${TONE[r.status]}`}>{PAY_LABEL[r.status]}</span>
        </div>
      </div>
      {r.status !== 'none' && (<>
        <dl className="grid sm:grid-cols-2 gap-x-6 gap-y-1 text-sm">
          <div><dt className="inline text-slate-400">UPI reference number: </dt><dd className="inline font-mono font-bold select-all">{r.utr}</dd></div>
          <div><dt className="inline text-slate-400">Paid from: </dt><dd className="inline font-bold">{r.payer}</dd></div>
          <div><dt className="inline text-slate-400">Entered: </dt><dd className="inline">{new Date(r.registered_at).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}</dd></div>
          {r.reviewed_by && <div><dt className="inline text-slate-400">Checked by: </dt><dd className="inline break-all">{r.reviewed_by}</dd></div>}
          {r.status === 'verified' && r.people != null && <div><dt className="inline text-slate-400">Confirmation email: </dt><dd className="inline font-bold">{r.mailed === r.people ? 'Sent' : r.mailed ? `Sent to ${r.mailed} of ${r.people}` : 'Not sent'}</dd></div>}
          {r.note && <div className="sm:col-span-2"><dt className="inline text-slate-400">Reason: </dt><dd className="inline">{r.note}</dd></div>}
        </dl>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={view} disabled={busy} aria-expanded={!!shot} className={`${key} bg-slate-800 text-slate-200 hover:text-white`}><ImageIcon className="w-4 h-4" />{shot ? 'Hide screenshot' : 'View screenshot'}</button>
          {r.status !== 'verified' && <button type="button" onClick={() => decide('verified')} disabled={busy} className={`${key} bg-emerald-400 text-black`}><Check className="w-4 h-4" />{busy ? 'Please wait…' : 'Approve'}</button>}
          {r.status === 'verified' && r.people != null && <button type="button" onClick={() => { setBusy(true); email(`${r.name}: `, r.mailed === r.people).finally(() => setBusy(false)); }} disabled={busy} className={`${key} bg-slate-800 text-slate-200 hover:text-white`}><Mail className="w-4 h-4" />{r.mailed === r.people ? 'Send email again' : 'Send email'}</button>}
          {r.status !== 'rejected' && why === null && <button type="button" onClick={() => { setWhy(''); setBad(false); }} disabled={busy} className={`${key} bg-slate-800 text-rose-300 hover:text-rose-200`}><X className="w-4 h-4" />Reject</button>}
        </div>
        {why !== null && (
          <form noValidate className="space-y-2" onSubmit={(e) => { e.preventDefault(); if (!why.trim()) { setBad(true); return; } decide('rejected', why.trim()); }}>
            <label className="block text-xs text-slate-300" htmlFor={`why-${r.id}`}>Reason, shown to the participant. The pass stops working.</label>
            <input id={`why-${r.id}`} autoFocus maxLength={200} value={why} onChange={(e) => { setWhy(e.target.value); setBad(false); }} aria-invalid={bad} placeholder="e.g. This payment is not in the bank record"
              className={`w-full px-3 py-2 rounded-lg bg-slate-950 border text-sm text-slate-200 ${bad ? 'border-rose-400' : 'border-slate-700'}`} />
            {bad && <p className="reg-err" role="alert">Please write the reason.</p>}
            <div className="flex gap-2">
              <button type="submit" disabled={busy} className={`${key} bg-rose-400 text-black`}>Reject payment</button>
              <button type="button" onClick={() => setWhy(null)} className={`${key} bg-slate-800 text-slate-200`}>Cancel</button>
            </div>
          </form>
        )}
        {shot && <a href={shot} download={`payment-${r.optimus_id}`} title="Save the screenshot" className="block w-fit"><img src={shot} alt={`Payment screenshot from ${r.name}`} className="max-h-[75vh] max-w-full rounded-lg border border-slate-700" /></a>}
      </>)}
    </li>
  );
}

export default function PaymentsTab() {
  const [rows, setRows] = useState<PaymentRow[]>([]);
  const [state, setState] = useState<'loading' | 'ready'>('loading');
  const [error, setError] = useState('');
  const [filter, setFilter] = useState<Filter>('pending');
  const [query, setQuery] = useState('');
  const load = () => { adminListPayments().then((r) => { setRows(r); setError(''); }, (e) => setError(backendError(e))).finally(() => setState('ready')); };
  useEffect(load, []);
  const q = query.trim().toLowerCase();
  const shown = rows.filter((r) => (filter === 'all' || r.status === filter) && (!q || [r.name, r.optimus_id, r.utr, r.payer, r.phone, r.team_name].some((v) => v?.toLowerCase().includes(q))));
  const of = (s: PaymentRow['status']) => rows.filter((r) => r.status === s);
  return (
    <div className="space-y-5 max-w-4xl">
      <p className="text-sm text-slate-300">Compare each UPI reference number and amount with the bank's own record before approving: a screenshot can be faked. Approving emails the participant (every member, for a team) their pass, events and QR. The Excel file in Registrations has a Payments sheet to send to the accounts office.</p>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {(['pending', 'verified', 'rejected', 'none'] as const).map((s) => (
          <div key={s} className="p-4 rounded-xl bg-slate-900 border border-slate-800">
            <div className="text-xs text-slate-400">{PAY_LABEL[s]}</div>
            <div className="text-2xl font-black">{of(s).length}</div>
            <div className="text-xs text-slate-400">{inr(of(s).reduce((n, r) => n + r.amount, 0))}</div>
          </div>
        ))}
      </div>
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
          <input value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Search payments" placeholder="Search name, Cosmos ID, UPI reference number, account name" className="w-full pl-9 pr-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-slate-200 text-sm" />
        </div>
        <Choose<Filter> label="Filter by payment" value={filter} onChange={setFilter} className="sm:!w-56"
          options={[{ value: 'all', label: 'All' }, ...(['pending', 'verified', 'rejected', 'none'] as const).map((s) => ({ value: s, label: PAY_LABEL[s] }))]} />
        <button type="button" onClick={load} className={`${key} bg-slate-800 text-slate-300 hover:text-white`}><RotateCcw className="w-3.5 h-3.5" />Refresh</button>
      </div>
      {error && <Note>{error}</Note>}
      {state === 'loading' && <p className="text-sm text-slate-500">Loading payments…</p>}
      <ul className="space-y-3">{shown.map((r) => <PaymentCard key={r.id} r={r} onChanged={load} />)}</ul>
      {state === 'ready' && !error && !shown.length && <p className="py-10 text-center text-sm text-slate-500">{rows.length ? 'No payments match.' : 'No registrations yet.'}</p>}
    </div>
  );
}
