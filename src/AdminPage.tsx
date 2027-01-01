import { ask, tell, CosmosIdField } from './formKit';
import { Choose, Suggest } from './Choose';
import SideScroll from './SideScroll';
import { Note } from './Note';
import React, { useState, useEffect, useRef } from 'react';
import {
  Shield, LogOut, Users, Calendar, Megaphone, Download, Trash2, Search, RotateCcw, Save, Eye, UserCheck, KeyRound, Upload, Award, MessageSquare,
  Star, Plus, ArrowUp, ArrowDown, ImagePlus, Images, UtensilsCrossed, ArrowLeft, X, IndianRupee, Clock
} from 'lucide-react';
import Maintenance from './Maintenance';
import PaymentsTab from './PaymentsTab';
import { Registration, Announcement, Overrides, VisitStats, getVisitStats } from './adminData';
import {
  BACKEND_ENABLED, AuthUser, watchUser, signOutUser, backendError,
  adminListRegistrations, adminListProfiles, adminListAttendance, adminDeleteRegistration,
  AttendanceRow, remoteOverrides, remoteSaveOverride, remoteDeleteOverride,
  remoteAnnouncements, remoteAddAnnouncement, remoteSetAnnouncementActive, remoteDeleteAnnouncement,
  fetchMyAccess, adminListScanners, adminGrantScanner, adminRevokeScanner, ScannerGrant,
  adminListAdmins, adminAddAdmin, adminRemoveAdmin, AdminEntry,
  fetchCertificateTemplate, adminSaveCertificateTemplate, adminDeleteCertificateTemplate, adminCertificateTemplates,
  adminListFeedback, FeedbackRow,
  fetchGallery, adminGalleryAdd, adminGalleryUpdate, adminGalleryReorder, adminGalleryDelete, GalleryItem,
  adminListFood, FoodRow, fetchSiteStatus, adminSetSiteFlag, SiteFlag, SiteStatus, adminViewTime, ViewTime, markPresent, markAbsent, adminListPayments
} from './backend';
import type { Profile } from './identity';
import { openSite, openStaffPage, markEntered, markStaffView } from './siteSwitch';
import {
  CertLayout, TextSpot, DEFAULT_LAYOUT, LAYOUT_FIELDS, cleanLayout, loadImg, drawOnTemplate, prepareTemplateImage
} from './certificate';
import { downloadWorkbook } from './exportExcel';
import {
  HEROES, PASSES, THEME, FEST_DAYS, EDITABLE_EVENT_FIELDS, inr, EventItem, PassId,
  SOCIAL_KEY, SOCIAL_NETWORKS, SocialId, cleanSocialUrl,
  Contact, COORDINATORS_KEY, COORDINATORS_MAX, OVERALL_DEFAULTS, cleanContacts, isPhone,
  GUESTS_KEY, SPONSORS_KEY, Guest, Sponsor, GUEST_TAGS, SPONSOR_TIERS, readGuests, readSponsors, safeLink
} from './App';
import { EVENT_SCHEDULE } from './schedule';

/* ------------------------------------------------------------------ *
 *  /admin — COSMOS'27 control room (frontend-only, see adminData.ts).
 * ------------------------------------------------------------------ */

const input = 'w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-slate-200 text-sm focus:outline-none focus:border-slate-500';
const label = 'text-[10px] font-mono tracking-widest text-slate-400 block mb-1';
const passName = (id: string) => PASSES.find((p) => p.id === id)?.name ?? id;

// Shown once the page is scrolled down a screen or so: back to the tabs in one press.
function GoTop() {
  const [on, setOn] = useState(false);
  useEffect(() => {
    const f = () => setOn(window.scrollY > 500);
    f(); window.addEventListener('scroll', f, { passive: true });
    return () => window.removeEventListener('scroll', f);
  }, []);
  if (!on) return null;
  const go = () => window.scrollTo({ top: 0, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  return <button type="button" onClick={go} className="adm-top key-sm"><ArrowUp aria-hidden="true" /> Go to top</button>;
}

// onSignOut: only for an account that cannot open the panel, so it can be changed; admins sign out on My Pass.
function Shell({ children, onSignOut }: { children: React.ReactNode; onSignOut?: () => void }) {
  return (
    <div className="adm min-h-screen text-slate-100 font-sans">
      <SideScroll />
      <header className="adm-head sticky top-0 z-10">
        <div className="relative max-w-7xl mx-auto px-4 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <img src={import.meta.env.BASE_URL + 'assets/cosmos-mark.webp'} alt="" className="w-8 h-8 object-contain" />
            <span className="adm-brand">COSMOS <span className="text-amber-400">'27</span></span>
          </div>
          {/* the panel's name in the centre, like the site's section labels: gold lettering between hazard stripes */}
          <div className="adm-title hidden md:flex absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 items-center gap-4 pointer-events-none" aria-label="Control room">
            <span className="adm-hatch" aria-hidden="true" />
            <span className="adm-title-text">Control room</span>
            <span className="adm-hatch adm-hatch-r" aria-hidden="true" />
          </div>
          <div className="flex items-center gap-2">
            <a
              href={import.meta.env.BASE_URL}
              onClick={(e) => { e.preventDefault(); openSite(); }}
              className="key-sm key-blue"
            >
              <ArrowLeft aria-hidden="true" /> Site
            </a>
            {onSignOut && (
              <button onClick={onSignOut} className="key-sm">
                <LogOut aria-hidden="true" /> Sign out
              </button>
            )}
          </div>
        </div>
      </header>
      <main className="max-w-7xl mx-auto px-4 py-8">{children}</main>
      <GoTop />
    </div>
  );
}

/* ============================ VISITORS ============================ */
// Seconds as people say them: "12 h 5 min", "8 min".
const timeText = (s: number) => {
  const m = Math.round(s / 60), h = Math.floor(m / 60);
  return !s ? '0 min' : !m ? 'Under 1 min' : !h ? `${m} min` : m % 60 ? `${h.toLocaleString('en-IN')} h ${m % 60} min` : `${h.toLocaleString('en-IN')} h`;
};

function VisitorStats() {
  const [stats, setStats] = useState<VisitStats | null>(null);
  const [error, setError] = useState(false);
  const [busy, setBusy] = useState(false);
  const load = () => {
    setError(false); setBusy(true);
    getVisitStats().then(setStats, () => setError(true)).finally(() => setBusy(false));
    if (BACKEND_ENABLED) adminViewTime().then(setViews, () => setViews(null));
  };
  const [views, setViews] = useState<ViewTime | null>(null);
  useEffect(load, []);

  const card = (Icon: typeof Eye, title: string, value: number | string | undefined, note: string) => (
    <div className="p-5 rounded-2xl bg-slate-900 border border-cyan-500/50 relative flex items-center gap-4">
      <button type="button" onClick={load} disabled={busy} aria-label={`Refresh ${title.toLowerCase()}`} title="Refresh" className="adm-re"><RotateCcw className={`w-4 h-4 ${busy ? 'animate-spin' : ''}`} /></button>
      <div className="w-12 h-12 shrink-0 rounded-xl bg-slate-950 border border-cyan-500/50 p-3 text-cyan-400"><Icon className="w-full h-full" /></div>
      <div>
        <div className={label}>{title}</div>
        <div className="text-3xl font-black text-cyan-400">{value == null ? '—' : value.toLocaleString('en-IN')}</div>
        <div className="text-[11px] text-slate-500">{note}</div>
      </div>
    </div>
  );

  return (
    <div className="mb-6 space-y-2">
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {card(UserCheck, 'UNIQUE VISITORS', stats?.visitors, 'Different browsers that opened the site')}
        {card(Eye, 'TOTAL VISITS', stats?.visits, 'Every time the site was opened')}
        {card(Clock, 'VIEWING TIME', views ? timeText(views.seconds) : undefined, 'Time spent on the site, without staff accounts')}
      </div>
      <div className="flex items-center gap-3 text-[11px] font-mono text-slate-500">
        {error && <span className="text-rose-400">Couldn't reach the visitor counter.</span>}
        {import.meta.env.DEV && <span>DEV SERVER: showing test counts, separate from the live site.</span>}
      </div>
    </div>
  );
}

/* ========================== REGISTRATIONS ========================= */
// A leading = + - @ would run as a formula when the CSV is opened in Excel, so such cells get a ' in front.
const csvCell = (v: unknown) => {
  const s = String(v ?? '');
  return `"${(/^[=+\-@\t\r]/.test(s) ? "'" + s : s).replace(/"/g, '""')}"`;
};

function RegistrationsTab() {
  const [rows, setRows] = useState<Registration[]>([]);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [exporting, setExporting] = useState(false);
  const [query, setQuery] = useState('');
  const [passFilter, setPassFilter] = useState<'all' | PassId>('all');

  const load = () => {
    setStatus('loading');
    adminListRegistrations().then((r) => { setRows(r); setStatus('ready'); }, () => setStatus('error'));
  };
  useEffect(load, []);

  const remove = async (r: Registration) => {
    if (!(await ask('Delete this registration?', `The registration for ${r.leader_name} is deleted. This cannot be undone.`, 'Delete'))) return;
    adminDeleteRegistration(r.id).then(() => { tell({ ok: true, text: `The registration for ${r.leader_name} is deleted.` }); load(); }, (e) => tell({ ok: false, text: backendError(e) }));
  };

  // One workbook with everything: a Participants sheet and a sheet per pass (same columns as the Google Sheet).
  const exportExcel = async () => {
    setExporting(true);
    try {
      // no Payments sheet while the database has no payments yet
      const [profiles, attendance, payments] = await Promise.all([adminListProfiles(), adminListAttendance(), adminListPayments().catch(() => [])]);
      await downloadWorkbook(rows, profiles, attendance, payments);
    } catch (e) {
      tell({ ok: false, text: backendError(e) });
    } finally {
      setExporting(false);
    }
  };

  const q = query.trim().toLowerCase();
  const shown = rows.filter((r) =>
    (passFilter === 'all' || r.pass === passFilter) &&
    (!q || [r.leader_name, r.team_name, r.email, r.phone, r.college, ...r.members].some((v) => v?.toLowerCase().includes(q)))
  );
  const total = shown.reduce((s, r) => s + r.amount, 0);

  const exportCsv = () => {
    const head = ['Registered at', 'Pass', 'Day', 'Team', 'Name / Leader', 'Members', 'Email', 'Phone', 'College', 'Amount'];
    const lines = shown.map((r) => [
      new Date(r.created_at).toLocaleString('en-IN'), passName(r.pass), r.day == null ? '' : FEST_DAYS[r.day],
      r.team_name, r.leader_name, r.members.join('; '), r.email, r.phone, r.college, r.amount
    ].map(csvCell).join(','));
    const blob = new Blob([[head.map(csvCell).join(','), ...lines].join('\n')], { type: 'text/csv' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `cosmos27-registrations-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 lg:grid-cols-7 gap-3">
        <div className="p-4 rounded-xl bg-slate-900 border border-slate-800">
          <div className={label}>REGISTRATIONS</div>
          <div className="text-2xl font-black">{shown.length}</div>
        </div>
        <div className="p-4 rounded-xl bg-slate-900 border border-slate-800">
          <div className={label}>AMOUNT DUE</div>
          <div className="text-2xl font-black text-amber-400">{inr(total)}</div>
        </div>
        {PASSES.map((p) => (
          <div key={p.id} className={`p-4 rounded-xl bg-slate-900 border ${THEME[p.theme].ring} hidden lg:block`}>
            <div className={label}>{p.name}</div>
            <div className={`text-2xl font-black ${THEME[p.theme].text}`}>{rows.filter((r) => r.pass === p.id).length}</div>
          </div>
        ))}
      </div>

      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search name, team, email, phone, college" className={`${input} pl-9`} />
        </div>
        <Choose<typeof passFilter> label="Filter by pass" value={passFilter} onChange={setPassFilter} className="sm:!w-52"
          options={[{ value: 'all', label: 'All passes' }, ...PASSES.map((p) => ({ value: p.id, label: p.name }))]} />
        <button onClick={load} className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-slate-800 text-slate-300 hover:text-white text-xs font-mono">
          <RotateCcw className="w-3.5 h-3.5" /> REFRESH
        </button>
        <button onClick={exportCsv} disabled={!shown.length} className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-slate-800 text-slate-200 hover:text-white text-xs font-mono font-bold tracking-widest disabled:opacity-50">
          <Download className="w-3.5 h-3.5" /> CSV
        </button>
        <button onClick={exportExcel} disabled={status !== 'ready' || exporting} className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-amber-400 text-black text-xs font-black tracking-widest disabled:opacity-50">
          <Download className="w-3.5 h-3.5" /> {exporting ? 'PREPARING…' : 'EXCEL'}
        </button>
      </div>
      {status === 'error' && <Note>Could not load registrations. Check your connection and that this Google account is an admin.</Note>}
      {status === 'loading' && <p className="text-xs font-mono text-slate-500">Loading registrations…</p>}

      <div className="overflow-x-auto rounded-xl border border-slate-800">
        <table className="w-full text-sm">
          <thead className="bg-slate-900 text-[10px] font-mono tracking-widest text-slate-400 text-left">
            <tr>
              {['WHEN', 'PASS', 'TEAM', 'NAME / LEADER', 'MEMBERS', 'CONTACT', 'COLLEGE', 'AMOUNT', ''].map((h) => (
                <th key={h} className="px-3 py-2.5 whitespace-nowrap">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800">
            {shown.map((r) => (
              <tr key={r.id} className="align-top hover:bg-slate-900/60">
                <td className="px-3 py-2.5 whitespace-nowrap text-slate-400 font-mono text-xs">{new Date(r.created_at).toLocaleString('en-IN', { dateStyle: 'short', timeStyle: 'short' })}</td>
                <td className="px-3 py-2.5 whitespace-nowrap text-xs font-mono">
                  {passName(r.pass)}{r.day != null && <span className="text-slate-500"> · {FEST_DAYS[r.day]}</span>}
                </td>
                <td className="px-3 py-2.5">{r.team_name || <span className="text-slate-600">—</span>}</td>
                <td className="px-3 py-2.5 font-bold">{r.leader_name}</td>
                <td className="px-3 py-2.5 text-slate-300">{r.members.length ? r.members.join(', ') : <span className="text-slate-600">—</span>}</td>
                <td className="px-3 py-2.5 text-xs">
                  <a href={`mailto:${r.email}`} className="block text-slate-300 hover:text-white">{r.email}</a>
                  <span className="text-slate-500">{r.phone}</span>
                </td>
                <td className="px-3 py-2.5 text-slate-300">{r.college}</td>
                <td className="px-3 py-2.5 whitespace-nowrap font-mono">{inr(r.amount)}</td>
                <td className="px-3 py-2.5">
                  <button onClick={() => remove(r)} aria-label={`Delete registration for ${r.leader_name}`} className="p-1.5 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-slate-800">
                    <Trash2 className="w-4 h-4" />
                  </button>
                </td>
              </tr>
            ))}
            {!shown.length && (
              <tr><td colSpan={9} className="px-3 py-10 text-center text-slate-500 text-sm">No registrations{q || passFilter !== 'all' ? ' match these filters' : ' yet'}.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/* ============================== EVENTS ============================ */
type EventDraft = { title: string; tag: string; team: string; prize: string; desc: string; rules: string; placeholder: boolean; venue: string; image: string; coordinators: Contact[] };

/** Rows for the form: the saved contacts, or one blank row. More are added with the button under them. */
const contactRows = (saved: unknown): Contact[] => {
  const rows = cleanContacts(saved, COORDINATORS_MAX);
  return rows.length ? rows : [{ name: '', phone: '' }];
};
/** Checks contact rows before saving: a phone needs a name, a name needs a valid phone. Returns an error or ''. */
const contactError = (rows: Contact[], what: string) => {
  for (const [i, c] of rows.entries()) {
    const name = c.name.trim(), phone = c.phone.trim();
    if (!name && !phone && c.photo) return `${what} ${i + 1}: enter the name for this photo.`;
    if (!name && !phone) continue;
    if (!name) return `${what} ${i + 1}: enter the name.`;
    if (!phone) return `${what} ${i + 1}: enter the phone number.`;
    if (!isPhone(phone)) return `${what} ${i + 1}: the phone number does not look right.`;
  }
  return '';
};

// Name + phone rows, each with a remove button, and a button that adds one more.
function ContactRows({ rows, onChange, prefix, idBase, rolePlaceholder = '' }: {
  rows: Contact[]; onChange: (rows: Contact[]) => void; prefix: string; idBase: string; rolePlaceholder?: string;
}) {
  const set = (i: number, k: keyof Contact, v: string) => onChange(rows.map((r, j) => (j === i ? { ...r, [k]: v } : r)));
  const add = () => {
    onChange([...rows, { name: '', phone: '' }]);
    requestAnimationFrame(() => document.getElementById(`${idBase}-n${rows.length}`)?.focus());
  };
  const remove = (i: number) => onChange(rows.length > 1 ? rows.filter((_, j) => j !== i) : [{ name: '', phone: '' }]);
  return (
    <div className="space-y-2">
      {rows.map((r, i) => (
        <div key={i} className="flex items-start gap-3 pb-2 border-b border-slate-800/60 last:border-0 last:pb-0">
          <ImagePick src={r.photo ?? ''} onPick={(photo) => set(i, 'photo', photo)} shape="avatar" label={`Photo of ${prefix.toLowerCase()} ${i + 1}`} />
          <div className="flex-1 min-w-0 grid grid-cols-2 gap-2">
          <div className="col-span-2">
            <div className="flex items-center justify-between gap-2">
              <label htmlFor={`${idBase}-n${i}`} className={label}>{prefix}{rows.length > 1 && ` ${i + 1}`} · NAME</label>
              {(rows.length > 1 || r.name || r.phone || r.role || r.photo) && (
                <button type="button" onClick={() => remove(i)} aria-label={`Remove ${r.name || `${prefix.toLowerCase()} ${i + 1}`}`} className="p-1.5 -my-1 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-slate-800"><Trash2 className="w-4 h-4" /></button>
              )}
            </div>
            <input id={`${idBase}-n${i}`} value={r.name} onChange={(e) => set(i, 'name', e.target.value)} maxLength={60} className={input} />
          </div>
          <div>
            <label htmlFor={`${idBase}-r${i}`} className={label}>DESIGNATION</label>
            <input id={`${idBase}-r${i}`} value={r.role ?? ''} onChange={(e) => set(i, 'role', e.target.value)} maxLength={40} placeholder={rolePlaceholder} className={input} />
          </div>
          <div>
            <label htmlFor={`${idBase}-p${i}`} className={label}>PHONE</label>
            <input id={`${idBase}-p${i}`} type="tel" inputMode="tel" value={r.phone} onChange={(e) => set(i, 'phone', e.target.value)} maxLength={20} placeholder="98765 43210" className={input} />
          </div>
          </div>
        </div>
      ))}
      {rows.length < COORDINATORS_MAX && (
        <button type="button" onClick={add} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-800 text-slate-200 hover:text-white text-xs font-bold"><Plus className="w-3.5 h-3.5" /> Add coordinator</button>
      )}
    </div>
  );
}
const toDraft = (ev: EventItem): EventDraft => ({
  title: ev.title, tag: ev.tag, team: ev.team, prize: ev.prize, desc: ev.desc,
  rules: ev.rules.join('\n'), placeholder: !!ev.placeholder, venue: ev.venue ?? '', image: ev.image ?? '',
  coordinators: contactRows(ev.coordinators)
});

function EventEditor({ ev, override, onSaved }: { ev: EventItem; override?: Record<string, unknown>; onSaved: () => void }) {
  const [draft, setDraft] = useState<EventDraft>(() => toDraft({ ...ev, ...(override as Partial<EventItem>) }));
  const set = (k: keyof EventDraft, v: string | boolean | Contact[]) => setDraft((d) => ({ ...d, [k]: v }));

  const save = async () => {
    const bad = contactError(draft.coordinators, 'Coordinator');
    if (bad) { tell({ ok: false, text: bad }); return; }
    const data: Record<string, unknown> = {
      ...draft,
      rules: draft.rules.split('\n').map((s) => s.trim()).filter(Boolean),
      venue: draft.venue.trim(),
      coordinators: cleanContacts(draft.coordinators, COORDINATORS_MAX)
    };
    // Store only the fields that differ from the built-in data, so later code changes still show through.
    for (const f of EDITABLE_EVENT_FIELDS) {
      const base = f === 'placeholder' ? !!ev.placeholder : f === 'coordinators' ? ev.coordinators ?? [] : f === 'venue' || f === 'image' ? ev[f] ?? '' : ev[f];
      if (JSON.stringify(data[f]) === JSON.stringify(base)) delete data[f];
    }
    try {
      if (Object.keys(data).length) await remoteSaveOverride(ev.id, data);
      else await remoteDeleteOverride(ev.id);
      tell({ ok: true, text: `${draft.title || ev.title} is saved. The site shows it the next time it is loaded.` });
      onSaved();
    } catch { tell({ ok: false, text: 'Could not save. Check your connection and try again.' }); }
  };
  const reset = async () => {
    if (!(await ask('Reset this event?', `"${ev.title}" goes back to its built-in details, and your edits are removed.`, 'Reset'))) return;
    try {
      await remoteDeleteOverride(ev.id);
      setDraft(toDraft(ev));
      tell({ ok: true, text: `${ev.title} is back to its built-in details.` });
      onSaved();
    } catch { tell({ ok: false, text: 'Could not reset. Check your connection and try again.' }); }
  };

  return (
    <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[10px] font-mono tracking-widest text-slate-500">ID: {ev.id}</span>
        {override && <span className="text-[10px] font-mono tracking-widest px-2 py-0.5 rounded border border-amber-500/50 text-amber-400">EDITED</span>}
      </div>
      <div className="grid sm:grid-cols-2 gap-3">
        <div className="sm:col-span-2"><label className={label}>TITLE</label><input value={draft.title} onChange={(e) => set('title', e.target.value)} className={input} /></div>
        <div><label className={label}>DOMAIN</label><input value={draft.tag} onChange={(e) => set('tag', e.target.value)} className={input} /></div>
        <div><label className={label}>TEAM</label><input value={draft.team} onChange={(e) => set('team', e.target.value)} className={input} /></div>
        <div><label className={label}>PRIZE</label><input value={draft.prize} onChange={(e) => set('prize', e.target.value)} className={input} /></div>
        <label className="flex items-center gap-2 text-xs text-slate-300 self-end pb-2">
          <input type="checkbox" checked={draft.placeholder} onChange={(e) => set('placeholder', e.target.checked)} />
          Placeholder (not yet confirmed)
        </label>
        <div className="sm:col-span-2">
          <label className={label}>VENUE</label>
          <input value={draft.venue} onChange={(e) => set('venue', e.target.value)} maxLength={80} placeholder="e.g. Anna Centenary Auditorium · Block A   (leave empty: the site says To be announced)" className={input} />
        </div>
        <div className="sm:col-span-2 flex flex-wrap items-start gap-3">
          <ImagePick src={draft.image} onPick={(image) => set('image', image)} shape="cover" label="EVENT POSTER" />
          <p className="flex-1 min-w-[10rem] text-[11px] leading-relaxed text-slate-500">Optional. Shown whole, above the event's description. It is shrunk before saving, so pages stay quick to load. The date and time follow the fest timetable and are not edited here.</p>
        </div>
        <div className="sm:col-span-2"><label className={label}>DESCRIPTION</label><textarea rows={3} value={draft.desc} onChange={(e) => set('desc', e.target.value)} className={input} /></div>
        <div className="sm:col-span-2"><label className={label}>RULES (ONE PER LINE)</label><textarea rows={3} value={draft.rules} onChange={(e) => set('rules', e.target.value)} className={input} /></div>
        <fieldset className="sm:col-span-2 p-3 rounded-lg border border-slate-800 space-y-2">
          <legend className="px-1 text-[10px] font-mono font-bold tracking-widest text-amber-300">EVENT COORDINATORS</legend>
          <ContactRows rows={draft.coordinators} onChange={(rows) => set('coordinators', rows)} prefix="COORDINATOR" idBase={`coord-${ev.id}`} />
        </fieldset>
      </div>
      <div className="flex items-center gap-2">
        <button onClick={save} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-amber-400 text-black text-xs font-black tracking-widest">
          <Save className="w-3.5 h-3.5" /> SAVE
        </button>
        {override && (
          <button onClick={reset} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-slate-800 text-slate-300 hover:text-white text-xs font-mono">
            <RotateCcw className="w-3.5 h-3.5" /> RESET
          </button>
        )}
      </div>
    </div>
  );
}

// The fest's overall coordinators: 3 students and 2 faculty, shown on the main page.
function OverallCoordinatorsEditor({ override, onSaved, canEdit }: { override?: Record<string, unknown>; onSaved: () => void; canEdit: boolean }) {
  const [students, setStudents] = useState(() => contactRows((override ?? OVERALL_DEFAULTS).students));
  const [faculty, setFaculty] = useState(() => contactRows((override ?? OVERALL_DEFAULTS).faculty));
  const [busy, setBusy] = useState(false);

  const save = async () => {
    const bad = contactError(students, 'Student coordinator') || contactError(faculty, 'Faculty coordinator');
    if (bad) { tell({ ok: false, text: bad }); return; }
    const data = { students: cleanContacts(students, COORDINATORS_MAX), faculty: cleanContacts(faculty, COORDINATORS_MAX) };
    setBusy(true);
    try {
      // saved even when empty: without a saved row the built-in names would come back
      await remoteSaveOverride(COORDINATORS_KEY, data);
      tell({ ok: true, text: 'Saved. The main page shows these the next time it is loaded.' });
      onSaved();
    } catch {
      tell({ ok: false, text: 'Could not save the coordinators.' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="p-5 rounded-2xl bg-slate-900 border border-amber-500/40 space-y-4">
      <div>
        <div className="text-[10px] font-mono tracking-widest text-slate-400">MAIN PAGE</div>
        <h2 className="text-2xl font-black tracking-wide uppercase text-slate-100">Overall coordinators</h2>
        <p className="text-xs text-slate-400 mt-1">The fest's overall student and faculty coordinators, shown in the main page's Contact section. Only the ones you fill in are shown.</p>
        {!canEdit && <p className="text-xs font-mono text-amber-300 mt-2">Only the super admin can change these.</p>}
      </div>
      <fieldset disabled={!canEdit} className="grid lg:grid-cols-2 gap-4 disabled:opacity-70">
        <fieldset className="p-3 rounded-xl bg-slate-950 border border-slate-800 space-y-2">
          <legend className="px-1 text-[10px] font-mono font-bold tracking-widest text-amber-300">STUDENT COORDINATORS</legend>
          <ContactRows rows={students} onChange={setStudents} prefix="STUDENT" idBase="overall-student" rolePlaceholder="Student coordinator" />
        </fieldset>
        <fieldset className="p-3 rounded-xl bg-slate-950 border border-slate-800 space-y-2 self-start">
          <legend className="px-1 text-[10px] font-mono font-bold tracking-widest text-cyan-300">FACULTY COORDINATORS</legend>
          <ContactRows rows={faculty} onChange={setFaculty} prefix="FACULTY" idBase="overall-faculty" rolePlaceholder="Faculty coordinator" />
        </fieldset>
      </fieldset>
      {canEdit && (
        <div className="flex items-center gap-3">
          <button onClick={save} disabled={busy} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-amber-400 text-black text-xs font-black tracking-widest disabled:opacity-50">
            <Save className="w-3.5 h-3.5" /> {busy ? 'SAVING…' : 'SAVE COORDINATORS'}
          </button>
        </div>
      )}
    </section>
  );
}

function PrizePoolEditor({ heroKey, base, override, onSaved }: { heroKey: string; base?: number; override?: Record<string, unknown>; onSaved: () => void }) {
  const current = typeof override?.prizePool === 'number' ? override.prizePool : base;
  const [value, setValue] = useState(current == null ? '' : String(current));
  const save = async () => {
    const n = Number(value);
    if (value.trim() === '' || !Number.isFinite(n) || n < 0) { tell({ ok: false, text: 'Enter the prize pool as a number.' }); return; }
    const id = `hero:${heroKey}`;
    try {
      if (n === base) await remoteDeleteOverride(id);
      else await remoteSaveOverride(id, { prizePool: n });
      tell({ ok: true, text: 'Prize pool saved.' });
      onSaved();
    } catch { tell({ ok: false, text: 'Could not save. Check your connection and try again.' }); }
  };
  return (
    <div className="flex items-end gap-2">
      <div>
        <label className={label}>ARENA PRIZE POOL (₹)</label>
        <input inputMode="numeric" value={value} onChange={(e) => setValue(e.target.value)} className={`${input} w-40`} />
      </div>
      <button onClick={save} className="px-3 py-2 rounded-lg bg-slate-800 text-slate-300 hover:text-white text-xs font-mono">SAVE</button>
    </div>
  );
}

// LinkedIn, Instagram and YouTube links for the site footer. A blank box hides that icon on the site.
function SocialLinksEditor({ override, onSaved }: { override?: Record<string, unknown>; onSaved: () => void }) {
  const [links, setLinks] = useState<Record<SocialId, string>>(() =>
    Object.fromEntries(SOCIAL_NETWORKS.map((n) => [n.id, typeof override?.[n.id] === 'string' ? (override[n.id] as string) : ''])) as Record<SocialId, string>);
  const [busy, setBusy] = useState(false);

  const save = async () => {
    const data: Record<string, string> = {};
    for (const n of SOCIAL_NETWORKS) {
      const raw = links[n.id].trim();
      if (!raw) continue;
      const url = cleanSocialUrl(n.id, raw);
      if (!url) { tell({ ok: false, text: `The ${n.label} link must point to ${n.hosts[0]}.` }); return; }
      data[n.id] = url;
    }
    setBusy(true);
    try {
      if (Object.keys(data).length) await remoteSaveOverride(SOCIAL_KEY, data);
      else await remoteDeleteOverride(SOCIAL_KEY);
      setLinks((l) => ({ ...l, ...data }));
      tell({ ok: true, text: 'Saved. The site footer shows these the next time it is loaded.' });
      onSaved();
    } catch {
      tell({ ok: false, text: 'Could not save the links.' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="p-5 rounded-2xl bg-slate-900 border border-slate-700 space-y-4">
      <div>
        <div className="text-[10px] font-mono tracking-widest text-slate-400">SITE FOOTER</div>
        <h2 className="text-2xl font-black tracking-wide uppercase text-slate-100">Social links</h2>
        <p className="text-xs text-slate-400 mt-1">Paste the page links. Leave a box empty to hide that icon.</p>
      </div>
      <div className="grid md:grid-cols-3 gap-3">
        {SOCIAL_NETWORKS.map(({ id, label: name, icon: Icon, hosts }) => (
          <div key={id}>
            <label htmlFor={`social-${id}`} className={`${label} flex items-center gap-1.5`}><Icon className="w-3.5 h-3.5" /> {name.toUpperCase()}</label>
            <input
              id={`social-${id}`}
              type="url"
              inputMode="url"
              value={links[id]}
              onChange={(e) => setLinks((l) => ({ ...l, [id]: e.target.value }))}
              placeholder={`https://${id === 'youtube' ? 'www.youtube.com/@' : `www.${hosts[0]}/`}…`}
              spellCheck={false}
              autoCapitalize="none"
              className={input}
            />
          </div>
        ))}
      </div>
      <div className="flex items-center gap-3">
        <button onClick={save} disabled={busy} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-amber-400 text-black text-xs font-black tracking-widest disabled:opacity-50">
          <Save className="w-3.5 h-3.5" /> {busy ? 'SAVING…' : 'SAVE LINKS'}
        </button>
      </div>
    </section>
  );
}

function EventsTab({ superAdmin }: { superAdmin: boolean }) {
  const [overrides, setOverrides] = useState<Overrides | null>(null);
  const [failed, setFailed] = useState(false);
  const reload = () => remoteOverrides().then((o) => { setOverrides(o); setFailed(false); }, () => setFailed(true));
  useEffect(() => { reload(); }, []);
  if (failed) return <Note>Could not load the event edits. Check your connection and that this Google account is an admin.</Note>;
  if (!overrides) return <p className="text-xs font-mono text-slate-500">Loading events…</p>;

  return (
    <div className="space-y-8">
      <p className="text-xs text-slate-400">Changes are saved for everyone and show on the public site the next time it is loaded.</p>
      {HEROES.map((h) => {
        const ht = THEME[h.theme];
        return (
          <section key={h.key} className={`p-5 rounded-2xl bg-slate-900 border ${ht.ring} space-y-4`}>
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <div className="text-[10px] font-mono tracking-widest text-slate-400">{h.role}</div>
                <h2 className={`text-2xl font-black tracking-wide uppercase ${ht.text}`}>{h.name}</h2>
              </div>
              {h.prizePool != null && <PrizePoolEditor heroKey={h.key} base={h.prizePool} override={overrides[`hero:${h.key}`]} onSaved={reload} />}
            </div>
            <div className="grid lg:grid-cols-2 gap-4">
              {h.events.map((ev) => <EventEditor key={ev.id} ev={ev} override={overrides[ev.id]} onSaved={reload} />)}
            </div>
          </section>
        );
      })}
      <SocialLinksEditor override={overrides[SOCIAL_KEY]} onSaved={reload} />
      <OverallCoordinatorsEditor override={overrides[COORDINATORS_KEY]} onSaved={reload} canEdit={superAdmin} />
    </div>
  );
}

/* ======================== GUESTS & SPONSORS ======================= */
// Pictures are shrunk in the browser before saving (they are stored with the list and every visitor loads them),
// so a phone photo of several MB becomes a small WebP of a few tens of KB.
const shrinkImage = async (file: File, maxW: number, maxH: number): Promise<string> => {
  if (!file.type.startsWith('image/')) throw new Error('Choose an image file.');
  if (file.size > 12 * 1024 * 1024) throw new Error('That image is over 12 MB.');
  const bmp = await createImageBitmap(file);
  const k = Math.min(1, maxW / bmp.width, maxH / bmp.height);
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(bmp.width * k));
  c.height = Math.max(1, Math.round(bmp.height * k));
  c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height);
  bmp.close?.();
  const webp = c.toDataURL('image/webp', 0.82);
  return webp.startsWith('data:image/webp') ? webp : c.toDataURL('image/png');
};
// Gallery photos: straight from a phone or a camera, any size. The server takes a preview of at most 300,000 characters
// and a large version of at most 2,500,000, so each is saved a little smaller until it fits.
const galleryPhoto = async (file: File): Promise<[string, string]> => {
  if (file.size > 60 * 1024 * 1024) throw new Error('that photo is over 60 MB.');
  const bmp = await createImageBitmap(file).catch(() => { throw new Error(/hei[cf]/i.test(file.type + file.name)
    ? 'this browser cannot open iPhone HEIC photos. Save it as JPG first.' : 'could not open that picture. Use a JPG, PNG or WebP file.'); });
  const fit = (max: number, limit: number) => {
    const c = document.createElement('canvas'), x = c.getContext('2d');
    for (let side = max; x && side > max / 3; side *= 0.8) {
      const k = Math.min(1, side / bmp.width, side / bmp.height);
      c.width = Math.max(1, Math.round(bmp.width * k));
      c.height = Math.max(1, Math.round(bmp.height * k));
      x.fillStyle = '#fff';   // JPEG has no see-through parts
      x.fillRect(0, 0, c.width, c.height);
      x.drawImage(bmp, 0, 0, c.width, c.height);
      for (const q of [0.82, 0.7, 0.55]) {
        let out = c.toDataURL('image/webp', q);
        if (!out.startsWith('data:image/webp')) out = c.toDataURL('image/jpeg', q);   // browsers that cannot write WebP
        if (out.length > 200 && out.length <= limit) return out;
      }
    }
    throw new Error('could not make that photo small enough. Try another one.');
  };
  try { return [fit(640, 280_000), fit(1600, 1_600_000)]; } finally { bmp.close?.(); }
};
const newKey = () => Math.random().toString(36).slice(2, 10);

const PICK = {
  portrait: { box: 'w-24 h-32 rounded-lg bg-slate-950', img: 'w-full h-full object-cover', max: [640, 860] },
  logo: { box: 'w-36 h-20 rounded-lg bg-white', img: 'max-w-full max-h-full object-contain p-2', max: [520, 300] },
  cover: { box: 'w-44 h-28 rounded-lg bg-slate-950', img: 'w-full h-full object-contain', max: [960, 960] },
  avatar: { box: 'w-14 h-14 mt-4 rounded-full bg-slate-950', img: 'w-full h-full object-cover', max: [320, 320] }
} as const;

function ImagePick({ src, onPick, shape = 'portrait', label: text }: { src: string; onPick: (d: string) => void; shape?: keyof typeof PICK; label: string }) {
  const file = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);   // a picture is being dragged over the box
  const look = PICK[shape];
  const use = async (f?: File) => {
    if (!f) return;
    try {
      onPick(await shrinkImage(f, look.max[0], look.max[1]));
      tell({ ok: true, text: 'Picture added. Press Save to put it on the site.' });
    } catch (x) {
      const why = (x as Error).message;
      tell({ ok: false, text: /^(Choose an image|That image is over)/.test(why) ? why : 'Could not read that picture. Use a JPG, PNG or WebP file.' });
    }
  };
  return (
    <div className="space-y-1">
      {/* a real button that opens the file window itself; a picture can also be dropped on it */}
      <button
        type="button"
        onClick={() => file.current?.click()}
        onDragOver={(e) => { e.preventDefault(); setOver(true); }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => { e.preventDefault(); setOver(false); use(e.dataTransfer.files[0]); }}
        aria-label={`${src ? 'Change' : 'Add'} ${text.toLowerCase()}`}
        className={`adm-pick relative flex items-center justify-center overflow-hidden border border-dashed ${over ? 'is-over' : ''} ${look.box}`}
      >
        {src ? <img src={src} alt="" className={look.img} />
             : <span className="flex flex-col items-center gap-1 text-[10px] font-mono text-slate-500"><ImagePlus className="w-5 h-5" aria-hidden="true" />{shape === 'avatar' ? null : text}{shape === 'cover' && <small>Click or drop a picture</small>}</span>}
      </button>
      <input ref={file} type="file" accept="image/*" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; use(f); }} />
      {src && <button type="button" onClick={() => onPick('')} className="block text-[10px] font-mono text-slate-500 hover:text-rose-400">{shape === 'avatar' ? 'REMOVE' : 'REMOVE PICTURE'}</button>}
    </div>
  );
}

// Up / down / remove for one row of a list.
function RowTools({ i, n, onMove, onRemove }: { i: number; n: number; onMove: (d: -1 | 1) => void; onRemove: () => void }) {
  const b = 'p-1.5 rounded-md border border-slate-800 text-slate-400 hover:text-white disabled:opacity-30';
  return (
    <div className="flex sm:flex-col gap-1.5">
      <button type="button" aria-label="Move up" disabled={i === 0} onClick={() => onMove(-1)} className={b}><ArrowUp className="w-3.5 h-3.5" /></button>
      <button type="button" aria-label="Move down" disabled={i === n - 1} onClick={() => onMove(1)} className={b}><ArrowDown className="w-3.5 h-3.5" /></button>
      <button type="button" aria-label="Remove" onClick={onRemove} className={`${b} hover:text-rose-400`}><Trash2 className="w-3.5 h-3.5" /></button>
    </div>
  );
}
const move = <T,>(list: T[], i: number, d: -1 | 1) => {
  const j = i + d;
  if (j < 0 || j >= list.length) return list;
  const out = [...list];
  [out[i], out[j]] = [out[j], out[i]];
  return out;
};

function SaveBar({ busy, onSave, what }: { busy: boolean; onSave: () => void; what: string }) {
  return (
    <div className="flex flex-wrap items-center gap-3">
      <button onClick={onSave} disabled={busy} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-amber-400 text-black text-xs font-black tracking-widest disabled:opacity-50">
        <Save className="w-3.5 h-3.5" /> {busy ? 'SAVING…' : `SAVE ${what}`}
      </button>
    </div>
  );
}

function GuestsEditor({ initial, onSaved }: { initial: Guest[]; onSaved: () => void }) {
  const [rows, setRows] = useState<Guest[]>(initial);
  const [busy, setBusy] = useState(false);
  const set = (i: number, patch: Partial<Guest>) => setRows((r) => r.map((g, k) => (k === i ? { ...g, ...patch } : g)));
  const save = async () => {
    const bad = rows.find((g) => g.revealed && !g.name.trim());
    if (bad) { tell({ ok: false, text: 'A revealed guest needs a name (or untick "Show on site").' }); return; }
    setBusy(true);
    try {
      if (rows.length) await remoteSaveOverride(GUESTS_KEY, { items: rows.map((g) => ({ ...g, name: g.name.trim(), role: g.role.trim(), tag: g.tag.trim() || 'Guest' })) });
      else await remoteDeleteOverride(GUESTS_KEY);
      tell({ ok: true, text: 'Saved. The site shows this the next time it is loaded.' });
      onSaved();
    } catch {
      tell({ ok: false, text: 'Could not save. The pictures may be too large: try smaller ones.' });
    } finally { setBusy(false); }
  };
  return (
    <section className="p-5 rounded-2xl bg-slate-900 border border-amber-500/30 space-y-4">
      <div>
        <div className="text-[10px] font-mono tracking-widest text-slate-400">HOME PAGE · AFTER THE TIMELINE</div>
        <h2 className="text-2xl font-black tracking-wide uppercase text-slate-100">Chief guests</h2>
        <p className="text-xs text-slate-400 mt-1">
          The first guest is the headline. Untick "Show on site" to keep a guest as an encrypted "to be announced" card.
          With no guests saved, the site shows five "to be announced" cards: the chief guest and four more.
        </p>
      </div>
      <div className="space-y-3">
        {rows.map((g, i) => (
          <div key={g.id} className="flex flex-col sm:flex-row gap-4 p-4 rounded-xl bg-slate-950 border border-slate-800">
            <ImagePick src={g.photo} onPick={(photo) => set(i, { photo })} label="PHOTO" />
            <div className="flex-1 grid sm:grid-cols-2 gap-3 content-start">
              <div><label className={label}>NAME</label><input className={input} value={g.name} onChange={(e) => set(i, { name: e.target.value })} placeholder="e.g. Thiru …" /></div>
              <div><label className={label}>LABEL</label><Suggest className={input} label="Label" options={GUEST_TAGS} value={g.tag} onChange={(tag) => set(i, { tag })} placeholder="Chief Guest" /></div>
              <div className="sm:col-span-2"><label className={label}>DESIGNATION</label><input className={input} value={g.role} onChange={(e) => set(i, { role: e.target.value })} placeholder="e.g. Honourable Minister for Higher Education" /></div>
              <label className="sm:col-span-2 inline-flex items-center gap-2 text-xs font-mono text-slate-300">
                <input type="checkbox" checked={g.revealed} onChange={(e) => set(i, { revealed: e.target.checked })} /> SHOW ON SITE (untick: "to be announced")
              </label>
            </div>
            <RowTools i={i} n={rows.length} onMove={(d) => setRows((r) => move(r, i, d))} onRemove={() => setRows((r) => r.filter((_, k) => k !== i))} />
          </div>
        ))}
        {!rows.length && <p className="text-xs font-mono text-slate-500">No guests saved yet.</p>}
      </div>
      <button type="button" onClick={() => setRows((r) => [...r, { id: newKey(), name: '', role: '', tag: r.length ? 'Guest of Honour' : 'Chief Guest', photo: '', revealed: true }])}
        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-700 text-slate-300 hover:text-white text-xs font-mono">
        <Plus className="w-3.5 h-3.5" /> ADD GUEST
      </button>
      <SaveBar busy={busy} onSave={save} what="GUESTS" />
    </section>
  );
}

function SponsorsEditor({ initial, onSaved }: { initial: Sponsor[]; onSaved: () => void }) {
  const [rows, setRows] = useState<Sponsor[]>(initial);
  const [busy, setBusy] = useState(false);
  const set = (i: number, patch: Partial<Sponsor>) => setRows((r) => r.map((x, k) => (k === i ? { ...x, ...patch } : x)));
  const save = async () => {
    const bad = rows.find((x) => !x.name.trim());
    if (bad) { tell({ ok: false, text: 'Every sponsor needs a name.' }); return; }
    const badUrl = rows.find((x) => x.url.trim() && !safeLink(x.url));
    if (badUrl) { tell({ ok: false, text: `The website for ${badUrl.name} is not a valid link.` }); return; }
    setBusy(true);
    try {
      if (rows.length) await remoteSaveOverride(SPONSORS_KEY, { items: rows.map((x) => ({ ...x, name: x.name.trim(), tier: x.tier.trim() || 'Partner', url: x.url.trim() ? safeLink(x.url) : '' })) });
      else await remoteDeleteOverride(SPONSORS_KEY);
      tell({ ok: true, text: 'Saved. The site shows this the next time it is loaded.' });
      onSaved();
    } catch {
      tell({ ok: false, text: 'Could not save. The logos may be too large: try smaller ones.' });
    } finally { setBusy(false); }
  };
  return (
    <section className="p-5 rounded-2xl bg-slate-900 border border-cyan-500/30 space-y-4">
      <div>
        <div className="text-[10px] font-mono tracking-widest text-slate-400">HOME PAGE · AFTER THE CHIEF GUESTS</div>
        <h2 className="text-2xl font-black tracking-wide uppercase text-slate-100">Sponsors &amp; partners</h2>
        <p className="text-xs text-slate-400 mt-1">
          Sponsors are grouped by tier on the site, in this order: {SPONSOR_TIERS.join(', ')}; any other tier comes after.
          Logos look best on a transparent or white background. With no sponsors saved, the site shows "slot open" patches.
        </p>
      </div>
      <div className="space-y-3">
        {rows.map((x, i) => (
          <div key={x.id} className="flex flex-col sm:flex-row gap-4 p-4 rounded-xl bg-slate-950 border border-slate-800">
            <ImagePick src={x.logo} onPick={(logo) => set(i, { logo })} shape="logo" label="LOGO" />
            <div className="flex-1 grid sm:grid-cols-3 gap-3 content-start">
              <div><label className={label}>NAME</label><input className={input} value={x.name} onChange={(e) => set(i, { name: e.target.value })} placeholder="Company name" /></div>
              <div><label className={label}>TIER</label><Suggest className={input} label="Tier" options={SPONSOR_TIERS} value={x.tier} onChange={(tier) => set(i, { tier })} placeholder="Title Sponsor" /></div>
              <div><label className={label}>WEBSITE (OPTIONAL)</label><input className={input} type="url" inputMode="url" value={x.url} onChange={(e) => set(i, { url: e.target.value })} placeholder="https://…" spellCheck={false} autoCapitalize="none" /></div>
            </div>
            <RowTools i={i} n={rows.length} onMove={(d) => setRows((r) => move(r, i, d))} onRemove={() => setRows((r) => r.filter((_, k) => k !== i))} />
          </div>
        ))}
        {!rows.length && <p className="text-xs font-mono text-slate-500">No sponsors saved yet.</p>}
      </div>
      <button type="button" onClick={() => setRows((r) => [...r, { id: newKey(), name: '', tier: 'Partner', logo: '', url: '' }])}
        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-700 text-slate-300 hover:text-white text-xs font-mono">
        <Plus className="w-3.5 h-3.5" /> ADD SPONSOR
      </button>
      <SaveBar busy={busy} onSave={save} what="SPONSORS" />
    </section>
  );
}

/* ============================= GALLERY ============================ */
// Photos for the site's gallery. Each upload is shrunk in the browser twice: a small preview for the grid and a
// large version opened in the viewer. The site shows the gallery section only while there is at least one photo.
function GalleryTab() {
  const [items, setItems] = useState<GalleryItem[]>([]);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [busy, setBusy] = useState('');
  const [problems, setProblems] = useState<string[]>([]);
  const [edits, setEdits] = useState<Record<string, { caption: string; tag: string }>>({});
  const load = () => fetchGallery().then((r) => { setItems(r); setStatus('ready'); }, () => setStatus('error'));
  useEffect(() => { load(); }, []);

  const upload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = [...(e.target.files ?? [])];
    e.target.value = '';
    if (!files.length) return;
    tell(null);
    let done = 0;
    const bad: string[] = [];
    setProblems([]);
    for (const [k, f] of files.entries()) {
      setBusy(`Uploading ${k + 1} of ${files.length}…`);
      try {
        const [thumb, image] = await galleryPhoto(f);
        await adminGalleryAdd(thumb, image, '', '');
        done++;
      } catch (err) {
        bad.push(`${f.name}: ${err instanceof Error && !/^\{/.test(err.message) ? err.message : backendError(err)}`);
      }
    }
    setBusy('');
    setProblems(bad);   // stays under the button until the next upload
    if (done) tell({ ok: true, text: `${done} photo${done === 1 ? '' : 's'} added. The site shows them the next time it is loaded.` });
    load();
  };
  const field = (it: GalleryItem) => edits[it.id] ?? { caption: it.caption, tag: it.tag };
  const setField = (it: GalleryItem, patch: Partial<{ caption: string; tag: string }>) => setEdits((e) => ({ ...e, [it.id]: { ...field(it), ...patch } }));
  const saveText = async (it: GalleryItem) => {
    const f = field(it);
    if (f.caption === it.caption && f.tag === it.tag) return;
    try { await adminGalleryUpdate(it.id, f.caption, f.tag); tell({ ok: true, text: 'Saved.' }); load(); }
    catch (err) { tell({ ok: false, text: backendError(err) }); }
  };
  const move = async (i: number, d: -1 | 1) => {
    const j = i + d;
    if (j < 0 || j >= items.length) return;
    const next = [...items];
    [next[i], next[j]] = [next[j], next[i]];
    setItems(next);
    try { await adminGalleryReorder(next.map((x) => x.id)); } catch (err) { tell({ ok: false, text: backendError(err) }); load(); }
  };
  const remove = async (it: GalleryItem) => {
    if (!(await ask('Remove this photo?', 'It is taken off the gallery for everyone.', 'Remove'))) return;
    try { await adminGalleryDelete(it.id); tell({ ok: true, text: 'Photo removed.' }); load(); } catch (err) { tell({ ok: false, text: backendError(err) }); }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-2xl font-black tracking-wide uppercase text-slate-100">Gallery</h2>
          <p className="text-xs text-slate-400 mt-1 max-w-3xl">
            Photos for the site's gallery section. The section appears on the site only while there is at least one photo.
            The first photo is shown large. Captions and tags are optional.
          </p>
        </div>
        <div className="p-3 rounded-xl bg-slate-900 border border-slate-800 text-right">
          <div className={label}>PHOTOS</div>
          <div className="text-2xl font-black text-amber-400">{items.length} / 80</div>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <label className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-amber-400 text-black text-xs font-black tracking-widest cursor-pointer ${busy ? 'opacity-60 pointer-events-none' : ''}`}>
          <Upload className="w-3.5 h-3.5" /> {busy || 'UPLOAD PHOTOS'}
          <input type="file" accept="image/png,image/jpeg,image/webp" multiple onChange={upload} className="sr-only" aria-label="Upload gallery photos" />
        </label>
        <span className="text-[11px] font-mono text-slate-500">You can choose several at once.</span>
      </div>
      {problems.length > 0 && <Note>{problems.map((p) => <span key={p} className="block">Not added: {p}</span>)}</Note>}
      {status === 'error' && <Note>Could not load the gallery. Check your connection, or re-run supabase/schema.sql if it was not run yet.</Note>}
      {status === 'ready' && !items.length && <p className="py-10 text-center text-slate-500 text-sm">No photos yet: the gallery is hidden on the site.</p>}
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
        {items.map((it, i) => (
          <div key={it.id} className="p-3 rounded-2xl bg-slate-900 border border-slate-800 space-y-2">
            <div className="relative">
              <img src={it.thumb} alt="" className="w-full aspect-[4/3] object-cover rounded-lg" />
              {i === 0 && <span className="absolute left-2 top-2 px-2 py-0.5 rounded bg-amber-400 text-black text-[10px] font-black tracking-widest">SHOWN LARGE</span>}
            </div>
            <input value={field(it).caption} onChange={(e) => setField(it, { caption: e.target.value })} onBlur={() => saveText(it)} maxLength={80} placeholder="Caption (optional)" className={input} aria-label={`Caption for photo ${i + 1}`} />
            <input value={field(it).tag} onChange={(e) => setField(it, { tag: e.target.value })} onBlur={() => saveText(it)} maxLength={30} placeholder="Tag, e.g. Hackathon (optional)" className={input} aria-label={`Tag for photo ${i + 1}`} />
            <div className="flex items-center gap-1">
              <button onClick={() => move(i, -1)} disabled={i === 0} aria-label="Move earlier" className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 disabled:opacity-30"><ArrowUp className="w-4 h-4" /></button>
              <button onClick={() => move(i, 1)} disabled={i === items.length - 1} aria-label="Move later" className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 disabled:opacity-30"><ArrowDown className="w-4 h-4" /></button>
              <span className="flex-1 text-[10px] font-mono text-slate-500 text-center">#{i + 1}</span>
              <button onClick={() => remove(it)} aria-label="Remove photo" className="p-1.5 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-slate-800"><Trash2 className="w-4 h-4" /></button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function GuestsSponsorsTab() {
  const [overrides, setOverrides] = useState<Overrides | null>(null);
  const [failed, setFailed] = useState(false);
  const reload = () => remoteOverrides().then((o) => { setOverrides(o); setFailed(false); }, () => setFailed(true));
  useEffect(() => { reload(); }, []);
  if (failed) return <Note>Could not load the guests and sponsors. Check your connection and that this Google account is an admin.</Note>;
  if (!overrides) return <p className="text-xs font-mono text-slate-500">Loading…</p>;
  return (
    <div className="space-y-8">
      <GuestsEditor initial={readGuests(overrides[GUESTS_KEY])} onSaved={reload} />
      <SponsorsEditor initial={readSponsors(overrides[SPONSORS_KEY])} onSaved={reload} />
    </div>
  );
}

/* =========================== ANNOUNCEMENTS ======================== */
function AnnouncementsTab() {
  const [rows, setRows] = useState<Announcement[]>([]);
  const [message, setMessage] = useState('');
  const reload = () => remoteAnnouncements().then(setRows, () => {});
  useEffect(() => { reload(); }, []);

  const post = (e: React.FormEvent) => {
    e.preventDefault();
    if (!message.trim()) { tell({ ok: false, text: 'Please write the announcement first.' }); return; }
    remoteAddAnnouncement(message.trim()).then(() => { setMessage(''); tell({ ok: true, text: 'Announcement posted.' }); reload(); }, () => tell({ ok: false, text: 'Could not post the announcement.' }));
  };
  const remove = async (a: Announcement) => {
    if (!(await ask('Delete this announcement?', 'It is taken off the site for everyone.', 'Delete'))) return;
    remoteDeleteAnnouncement(a.id).then(() => { tell({ ok: true, text: 'Announcement deleted.' }); reload(); }, () => tell({ ok: false, text: 'Could not delete the announcement.' }));
  };

  return (
    <div className="space-y-5 max-w-3xl">
      <form onSubmit={post} noValidate className="p-4 rounded-xl bg-slate-900 border border-slate-800 space-y-3">
        <label className={label}>NEW ANNOUNCEMENT · SHOWN IN THE SITE'S ANNOUNCEMENTS SECTION</label>
        <textarea required maxLength={300} rows={2} value={message} onChange={(e) => setMessage(e.target.value)} placeholder="e.g. Registrations are open. Book your pass today." className={input} />
        <div className="flex items-center justify-between">
          <span className="text-[10px] font-mono text-slate-500">{message.length}/300</span>
          <button type="submit" className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-amber-400 text-black text-xs font-black tracking-widest">
            <Megaphone className="w-3.5 h-3.5" /> POST
          </button>
        </div>
      </form>
      <ul className="space-y-2">
        {rows.map((a) => (
          <li key={a.id} className={`p-4 rounded-xl border flex items-start gap-3 ${a.active ? 'bg-slate-900 border-amber-500/40' : 'bg-slate-950 border-slate-800 opacity-60'}`}>
            <div className="flex-1 space-y-1">
              <p className="text-sm text-slate-200">{a.message}</p>
              <p className="text-[10px] font-mono text-slate-500">{new Date(a.created_at).toLocaleString('en-IN')} · {a.active ? 'LIVE' : 'HIDDEN'}</p>
            </div>
            <button onClick={() => remoteSetAnnouncementActive(a.id, !a.active).then(reload, () => tell({ ok: false, text: 'Could not update the announcement.' }))} className="px-3 py-1.5 rounded-lg bg-slate-800 text-slate-300 hover:text-white text-[10px] font-mono tracking-widest">
              {a.active ? 'HIDE' : 'SHOW'}
            </button>
            <button onClick={() => remove(a)} aria-label="Delete announcement" className="p-1.5 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-slate-800">
              <Trash2 className="w-4 h-4" />
            </button>
          </li>
        ))}
        {!rows.length && <li className="text-sm text-slate-500">No announcements yet.</li>}
      </ul>
    </div>
  );
}

/* ============================== PAGE ============================== */
/* ============================ ATTENDANCE =========================== */
// Live view of what the scanners recorded: gate entry per day, and who attended each event.
const eventName = (id: string | null) => HEROES.flatMap((h) => h.events).find((e) => e.id === id)?.title ?? id ?? '';
const time = (iso: string) => new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

// A status that reads at a glance, and (when `onToggle` is given) changes it.
function Presence({ on, busy, onToggle, what }: { on: boolean; busy?: boolean; onToggle: () => void; what: string }) {
  return (
    <button type="button" disabled={busy} onClick={onToggle} aria-pressed={on} aria-label={`${what}: ${on ? 'present. Mark absent' : 'not marked. Mark present'}`}
      className={`adm-att ${on ? 'is-in' : ''}`}>
      <i aria-hidden="true" />{busy ? 'Saving…' : on ? 'Present' : 'Not marked'}
    </button>
  );
}

const download = (name: string, lines: unknown[][]) => {
  const blob = new Blob(['﻿' + lines.map((l) => l.map(csvCell).join(',')).join('\n')], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `${name}-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(a.href);
};

function AttendanceTab() {
  const [rows, setRows] = useState<AttendanceRow[]>([]);
  const [regs, setRegs] = useState<Registration[]>([]);
  const [people, setPeople] = useState<Profile[]>([]);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [view, setView] = useState<'people' | 'entry' | string>('people');   // 'people', 'entry' or an event id
  const [query, setQuery] = useState('');
  const [day, setDay] = useState<0 | 1>(0);
  const [only, setOnly] = useState<'all' | 'in' | 'out'>('all');
  const [busy, setBusy] = useState('');
  const [addId, setAddId] = useState('');

  const load = () => Promise.all([adminListAttendance(), adminListRegistrations(), adminListProfiles()])
    .then(([a, r, p]) => { setRows(a); setRegs(r); setPeople(p); setStatus('ready'); }, () => setStatus('error'));
  useEffect(() => { load(); const t = setInterval(load, 30000); return () => clearInterval(t); }, []);

  const entry = rows.filter((r) => r.kind === 'entry');
  const eventRows = rows.filter((r) => r.kind === 'event');
  const allEvents = HEROES.flatMap((h) => h.events);
  const q = query.trim().toLowerCase();
  const found = (values: string[]) => !q || values.some((v) => v.toLowerCase().includes(q));
  const atGate = new Set(entry.map((r) => `${r.optimusId}:${r.day}`));
  const listed = view === 'people' ? [] : (view === 'entry' ? entry : eventRows.filter((r) => r.eventId === view)).filter((r) => found([r.name, r.optimusId, r.college]));
  const shownPeople = view !== 'people' ? [] : people.filter((p) =>
    found([p.name, p.id, p.college]) && (only === 'all' || atGate.has(`${p.id}:${day}`) === (only === 'in')));
  const eventsOf = (id: string) => [...new Set(eventRows.filter((r) => r.optimusId === id).map((r) => eventName(r.eventId)))];

  // Every change goes through the same server functions as the scanner, which check who is asking.
  const change = async (id: string, present: boolean, mode: 'entry' | 'event', eventId: string | null, onDay: number) => {
    const where = mode === 'entry' ? `the gate on ${FEST_DAYS[onDay]}` : eventName(eventId);
    if (!present && !(await ask('Remove this attendance?', `${id} will no longer be marked present at ${where}.`, 'Remove'))) return;
    setBusy(`${id}:${mode}:${eventId}:${onDay}`);
    tell(null);
    try {
      if (present) {
        const res = await markPresent(id, mode, eventId, onDay);
        const why: Record<string, string> = {
          marked: `${res.name || id} marked present at ${where}.`,
          already: `${res.name || id} was already marked at ${where}.`,
          'not-registered': `${res.name || id} has not booked ${where}.`,
          'wrong-day': `${where} is not on ${FEST_DAYS[onDay]}.`
        };
        tell({ ok: res.status === 'marked' || res.status === 'already', text: why[res.status] ?? `${where}: ${res.status}` });
        if (res.status === 'marked') setAddId('');
      } else {
        const res = await markAbsent(id, mode, eventId, onDay);
        tell({ ok: true, text: res.status === 'unmarked' ? `Removed ${id} from ${where}.` : `${id} was not marked at ${where}.` });
      }
      await load();
    } catch (e) {
      tell({ ok: false, text: backendError(e) });
    } finally {
      setBusy('');
    }
  };

  const exportCsv = () => view === 'people'
    ? download('cosmos27-attendance-participants', [['Cosmos ID', 'Name', 'College', ...FEST_DAYS.map((d) => `Gate ${d}`), 'Events attended'],
        ...shownPeople.map((p) => [p.id, p.name, p.college, ...[0, 1].map((d) => (atGate.has(`${p.id}:${d}`) ? 'Present' : 'Not marked')), eventsOf(p.id).join('; ')])])
    : download(`cosmos27-attendance-${view}`, [['Cosmos ID', 'Name', 'College', 'Day', 'Scanned at', 'By', 'Manual'],
        ...listed.map((r) => [r.optimusId, r.name, r.college, FEST_DAYS[r.day], time(r.at), r.by, r.manual ? 'yes' : ''])]);

  const stat = (title: string, value: React.ReactNode, detail: string, tone = 'text-cyan-400') => (
    <div className="p-4 rounded-xl bg-slate-900 border border-slate-800">
      <div className={label}>{title}</div>
      <div className={`text-2xl font-black ${tone}`}>{value}</div>
      <div className="text-[11px] text-slate-500">{detail}</div>
    </div>
  );
  const chip = (on: boolean) => `shrink-0 px-4 py-2.5 rounded-lg border text-[11px] font-mono font-bold tracking-widest whitespace-nowrap ${on ? 'border-amber-500/50 text-amber-400 bg-slate-900' : 'border-slate-800 text-slate-400 hover:text-white'}`;
  const gateStat = (d: 0 | 1) => {
    const n = entry.filter((r) => r.day === d).length;
    return stat(`AT THE GATE · DAY ${d + 1}`, <>{n}<span className="text-sm text-slate-500"> / {people.length}</span></>, FEST_DAYS[d], 'text-emerald-400');
  };
  const th = (h: string) => <th key={h} className="px-4 py-3 text-[10px] font-mono tracking-widest text-slate-400 font-normal whitespace-nowrap">{h}</th>;
  const empty = (cols: number, text: string) => <tr><td colSpan={cols} className="px-4 py-8 text-center text-xs font-mono text-slate-500">{text}</td></tr>;
  const eventDay = EVENT_SCHEDULE[view]?.day ?? 0;

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {stat('REGISTRATIONS', regs.length, 'passes registered')}
        {gateStat(0)}
        {gateStat(1)}
        {stat('EVENT SCANS', eventRows.length, 'across all events', 'text-amber-400')}
      </div>

      <div className="flex flex-wrap gap-2">
        <button onClick={() => setView('people')} aria-pressed={view === 'people'} className={chip(view === 'people')}>PARTICIPANTS · {people.length}</button>
        <button onClick={() => setView('entry')} aria-pressed={view === 'entry'} className={chip(view === 'entry')}>GATE ENTRY · {entry.length}</button>
        {allEvents.map((e) => (
          <button key={e.id} onClick={() => setView(e.id)} aria-pressed={view === e.id} className={chip(view === e.id)}>
            {e.title} · {eventRows.filter((r) => r.eventId === e.id).length}
          </button>
        ))}
      </div>

      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search name, Cosmos ID, college" aria-label="Search attendance" className={`${input} pl-9`} />
        </div>
        {view === 'people' && (
          <>
            <Choose<0 | 1> label="Day to filter by" value={day} onChange={setDay} className="sm:!w-48"
              options={[{ value: 0, label: `Day 1 · ${FEST_DAYS[0]}` }, { value: 1, label: `Day 2 · ${FEST_DAYS[1]}` }]} />
            <Choose<'all' | 'in' | 'out'> label="Attendance status" value={only} onChange={setOnly} className="sm:!w-56"
              options={[{ value: 'all', label: 'Everyone' }, { value: 'in', label: 'Present that day' }, { value: 'out', label: 'Not marked that day' }]} />
          </>
        )}
        <button onClick={load} className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-slate-800 text-slate-300 hover:text-white text-xs font-mono"><RotateCcw className="w-3.5 h-3.5" /> REFRESH</button>
        <button onClick={exportCsv} disabled={!(shownPeople.length || listed.length)} className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-slate-800 text-slate-300 hover:text-white text-xs font-mono disabled:opacity-40"><Download className="w-3.5 h-3.5" /> CSV</button>
      </div>

      {view !== 'people' && view !== 'entry' && (
        <form className="flex flex-col sm:flex-row gap-3" onSubmit={(e) => { e.preventDefault(); if (addId.trim()) change(addId.trim().toUpperCase(), true, 'event', view, eventDay); }}>
          <CosmosIdField value={addId} onChange={setAddId} aria-label="Last four numbers of the Cosmos ID to mark present" wrap="sm:!w-56" className={`${input} font-mono`} />
          <button type="submit" disabled={!!busy || !addId.trim()} className="px-4 py-2 rounded-lg bg-amber-400 text-black text-xs font-black tracking-widest disabled:opacity-50">MARK PRESENT · {eventName(view)}</button>
        </form>
      )}

      {status === 'error' && <Note>Could not load attendance. Check your connection and that this Google account is an admin.</Note>}
      {status === 'loading' && <p className="text-xs font-mono text-slate-500">Loading…</p>}

      <div className="rounded-2xl bg-slate-900 border border-slate-800 overflow-x-auto">
        {view === 'people' ? (
          <table className="adm-people w-full text-sm">
            <thead><tr className="text-left border-b border-slate-800">{['COSMOS ID', 'NAME', 'COLLEGE', `GATE ${FEST_DAYS[0]}`, `GATE ${FEST_DAYS[1]}`, 'EVENTS ATTENDED'].map(th)}</tr></thead>
            <tbody>
              {shownPeople.map((p) => (
                <tr key={p.id} className="border-b border-slate-800/70 last:border-0">
                  <td className="px-4 py-2.5 font-mono text-amber-300 whitespace-nowrap">{p.id}</td>
                  <td className="px-4 py-2.5 font-bold text-slate-100">{p.name}</td>
                  <td className="px-4 py-2.5 text-slate-400">{p.college}</td>
                  {([0, 1] as const).map((d) => (
                    <td key={d} className="adm-gate px-4 py-2 whitespace-nowrap" data-label={`Gate ${FEST_DAYS[d]}`}>
                      <Presence on={atGate.has(`${p.id}:${d}`)} busy={busy === `${p.id}:entry:null:${d}`} what={`${p.name}, gate, ${FEST_DAYS[d]}`}
                        onToggle={() => change(p.id, !atGate.has(`${p.id}:${d}`), 'entry', null, d)} />
                    </td>
                  ))}
                  <td className="adm-events px-4 py-2.5 text-slate-300" data-label="Events attended">{eventsOf(p.id).join(', ') || <span className="text-slate-600">—</span>}</td>
                </tr>
              ))}
              {!shownPeople.length && status === 'ready' && empty(6, people.length ? 'Nobody matches these filters.' : 'No participants yet.')}
            </tbody>
          </table>
        ) : (
          <table className="w-full text-sm">
            <thead><tr className="text-left border-b border-slate-800">{['COSMOS ID', 'NAME', 'COLLEGE', 'DAY', 'SCANNED AT', 'BY', ''].map(th)}</tr></thead>
            <tbody>
              {listed.map((r) => (
                <tr key={`${r.optimusId}:${r.kind}:${r.eventId}:${r.day}`} className="border-b border-slate-800/70 last:border-0">
                  <td className="px-4 py-2.5 font-mono text-amber-300 whitespace-nowrap">{r.optimusId}</td>
                  <td className="px-4 py-2.5 font-bold text-slate-100">{r.name}</td>
                  <td className="px-4 py-2.5 text-slate-400">{r.college}</td>
                  <td className="px-4 py-2.5 text-slate-300 whitespace-nowrap">{FEST_DAYS[r.day]}</td>
                  <td className="px-4 py-2.5 text-slate-300 whitespace-nowrap">{time(r.at)}{r.manual && <span className="ml-2 text-[10px] font-mono text-amber-400">MANUAL</span>}</td>
                  <td className="px-4 py-2.5 text-slate-500 truncate max-w-[12rem]">{r.by}</td>
                  <td className="px-2 py-1.5 text-right">
                    <button type="button" disabled={!!busy} onClick={() => change(r.optimusId, false, r.kind, r.eventId, r.day)} aria-label={`Remove the attendance of ${r.name}`} title="Remove this mark"
                      className="p-1.5 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-slate-800"><Trash2 className="w-4 h-4" /></button>
                  </td>
                </tr>
              ))}
              {!listed.length && status === 'ready' && empty(7, view === 'entry' ? 'No gate check-ins yet.' : `No scans for ${eventName(view)} yet.`)}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

/* =========================== PERMISSIONS ========================== */
// While typing: anything that is (the start of) an Cosmos ID is shown in capitals from the first letter;
// once it can only be an e-mail it is shown in small letters (Google e-mails are not case-sensitive).
const ID_SO_FAR = /^\s*c(o(s(2(7(-\d{0,5})?)?)?)?)?\s*$/i;
const asIdOrEmail = (v: string) => (ID_SO_FAR.test(v) ? v.toUpperCase() : v.toLowerCase());
/** Four or five numbers alone are the end of a Cosmos ID. */
const fullId = (v: string) => (/^\d{4,5}$/.test(v) ? `COS27-${v}` : v);

// Who may open this admin panel. Added by Cosmos ID or Google e-mail; nobody can remove themselves.
function AdminsSection() {
  const [rows, setRows] = useState<AdminEntry[]>([]);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [who, setWho] = useState('');
  const [busy, setBusy] = useState(false);

  const load = () => {
    setStatus('loading');
    adminListAdmins().then((r) => { setRows(r); setStatus('ready'); }, () => setStatus('error'));
  };
  useEffect(load, []);

  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    const v = fullId(who.trim());
    if (!v) return;
    setBusy(true);
    tell(null);
    try {
      const r = await adminAddAdmin(/^cos27-/i.test(v) ? v.toUpperCase() : v.toLowerCase());
      tell({ ok: true, text: `${r.name ? `${r.name} (${r.email})` : r.email} is now an admin.` });
      setWho('');
      load();
    } catch (err) {
      tell({ ok: false, text: backendError(err) });
    } finally {
      setBusy(false);
    }
  };

  const remove = async (a: AdminEntry) => {
    if (!(await ask('Remove this admin?', `${a.name ? `${a.name} (${a.email})` : a.email} will lose access to this panel straight away.`, 'Remove'))) return;
    try {
      await adminRemoveAdmin(a.email);
      tell({ ok: true, text: `${a.email} is removed as admin.` });
      load();
    } catch (err) {
      tell({ ok: false, text: backendError(err) });
    }
  };

  return (
    <section className="space-y-3">
      <form onSubmit={add} className="p-4 rounded-xl bg-slate-900 border border-cyan-500/40 space-y-3">
        <div>
          <label htmlFor="admin-who" className={label}>ADD AN ADMIN · COSMOS ID OR GOOGLE E-MAIL</label>
          <p className="text-xs text-slate-400 mb-2">
            Admins open this panel by signing in with that Google account. Someone with attendance-portal access must have it removed first.
          </p>
        </div>
        <div className="flex gap-2">
          <input
            id="admin-who"
            value={who}
            onChange={(e) => setWho(asIdOrEmail(e.target.value))}
            placeholder="Last four numbers of the ID, or name@gmail.com"
            spellCheck={false}
            autoCapitalize="none"
            className={`${input} font-mono`}
          />
          <button type="submit" disabled={busy || !who.trim()} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-cyan-400 text-black text-xs font-black tracking-widest whitespace-nowrap disabled:opacity-50">
            <Shield className="w-3.5 h-3.5" /> {busy ? 'ADDING…' : 'ADD ADMIN'}
          </button>
        </div>
      </form>

      {status === 'error' && <Note>Could not load the admin list.</Note>}
      <div className="rounded-2xl bg-slate-900 border border-slate-800 overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left border-b border-slate-800">
              {['GOOGLE ACCOUNT', 'NAME', 'COSMOS ID', ''].map((h) => <th key={h} className="px-4 py-3 text-[10px] font-mono tracking-widest text-slate-400 font-normal whitespace-nowrap">{h}</th>)}
            </tr>
          </thead>
          <tbody>
            {rows.map((a) => (
              <tr key={a.email} className="border-b border-slate-800/70 last:border-0">
                <td className="px-4 py-2.5 text-slate-200 max-w-[16rem] break-all">{a.email}{(a.super || a.me) && <span className="inline-flex flex-wrap gap-2 sm:ml-2 mt-1 sm:mt-0 align-middle">{a.super && <span className="px-1.5 py-0.5 rounded border border-amber-400/60 text-[10px] font-mono font-bold text-amber-300 break-normal">SUPER ADMIN</span>}{a.me && <span className="text-[10px] font-mono text-cyan-400">YOU</span>}</span>}</td>
                <td className="px-4 py-2.5 font-bold text-slate-100">{a.name ?? <span className="text-slate-600 font-normal">—</span>}</td>
                <td className="px-4 py-2.5 font-mono text-amber-300 whitespace-nowrap">{a.optimus_id ?? <span className="text-slate-600">—</span>}</td>
                <td className="px-4 py-2.5">
                  {!a.me && !a.super && (
                    <button onClick={() => remove(a)} aria-label={`Remove ${a.email} as admin`} className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-slate-800 text-[10px] font-mono tracking-widest">
                      <Trash2 className="w-3.5 h-3.5" /> REMOVE
                    </button>
                  )}
                </td>
              </tr>
            ))}
            {!rows.length && status === 'loading' && (
              <tr><td colSpan={4} className="px-4 py-6 text-center text-xs font-mono text-slate-500">Loading…</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function PermissionsTab() {
  return (
    <div className="space-y-10 max-w-3xl">
      <div className="space-y-3">
        <h2 className="text-sm font-black tracking-[0.2em] text-cyan-400">ADMINS</h2>
        <AdminsSection />
      </div>
      <div className="space-y-3">
        <h2 className="text-sm font-black tracking-[0.2em] text-amber-400">ATTENDANCE PORTAL ACCESS</h2>
        <ScannerAccess />
      </div>
    </div>
  );
}

// Who may open the attendance portal (/#scan), by Cosmos ID. These people can never open this panel.
function ScannerAccess() {
  const [rows, setRows] = useState<ScannerGrant[]>([]);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [id, setId] = useState('');
  const [busy, setBusy] = useState(false);

  const load = () => {
    setStatus('loading');
    adminListScanners().then((r) => { setRows(r); setStatus('ready'); }, () => setStatus('error'));
  };
  useEffect(load, []);

  const grant = async (e: React.FormEvent) => {
    e.preventDefault();
    const v = id.trim().toUpperCase();
    if (!/^COS27-\d{4,5}$/.test(v)) { tell({ ok: false, text: 'Type the last four numbers of the Cosmos ID.' }); return; }
    setBusy(true);
    tell(null);
    try {
      const r = await adminGrantScanner(v);
      tell({ ok: true, text: `${r.name} (${r.optimus_id}) can now open the attendance portal.` });
      setId('');
      load();
    } catch (err) {
      tell({ ok: false, text: backendError(err) });
    } finally {
      setBusy(false);
    }
  };

  const revoke = async (g: ScannerGrant) => {
    if (!(await ask('Remove scanner access?', `${g.name} (${g.optimus_id}) will no longer be able to open the attendance portal.`, 'Remove'))) return;
    try {
      await adminRevokeScanner(g.optimus_id);
      tell({ ok: true, text: `${g.name} (${g.optimus_id}) no longer has attendance-portal access.` });
      load();
    } catch (err) {
      tell({ ok: false, text: backendError(err) });
    }
  };

  return (
    <div className="space-y-5 max-w-3xl">
      <form onSubmit={grant} className="p-4 rounded-xl bg-slate-900 border border-amber-500/40 space-y-3">
        <div>
          <label htmlFor="perm-id" className={label}>GIVE ATTENDANCE-PORTAL ACCESS · COSMOS ID</label>
          <p className="text-xs text-slate-400 mb-2">
            On a laptop, the person signs in at <span className="font-mono text-slate-300">/#scan</span> with the Google account their Cosmos ID belongs to.
            They can mark gate entry and every event, but cannot open this admin panel.
          </p>
        </div>
        <div className="flex gap-2">
          <CosmosIdField
            id="perm-id"
            value={id}
            onChange={setId}
            className={`${input} font-mono`}
          />
          <button type="submit" disabled={busy || !id.trim()} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-amber-400 text-black text-xs font-black tracking-widest whitespace-nowrap disabled:opacity-50">
            <KeyRound className="w-3.5 h-3.5" /> {busy ? 'ADDING…' : 'GIVE ACCESS'}
          </button>
        </div>
      </form>

      {status === 'error' && <Note>Could not load the access list. Check your connection and that this Google account is an admin.</Note>}
      {status === 'loading' && !rows.length && <p className="text-xs font-mono text-slate-500">Loading…</p>}

      <div className="rounded-2xl bg-slate-900 border border-slate-800 overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left border-b border-slate-800">
              {['COSMOS ID', 'NAME', 'GOOGLE ACCOUNT', 'ADDED', ''].map((h) => <th key={h} className="px-4 py-3 text-[10px] font-mono tracking-widest text-slate-400 font-normal whitespace-nowrap">{h}</th>)}
            </tr>
          </thead>
          <tbody>
            {rows.map((g) => (
              <tr key={g.optimus_id} className="border-b border-slate-800/70 last:border-0">
                <td className="px-4 py-2.5 font-mono text-amber-300 whitespace-nowrap">{g.optimus_id}</td>
                <td className="px-4 py-2.5 font-bold text-slate-100">{g.name}<span className="block text-[11px] font-normal text-slate-500">{g.college}</span></td>
                <td className="px-4 py-2.5 text-slate-300 truncate max-w-[14rem]">{g.email}</td>
                <td className="px-4 py-2.5 text-slate-400 whitespace-nowrap text-xs">{time(g.granted_at)}<span className="block text-slate-600 truncate max-w-[12rem]">by {g.granted_by}</span></td>
                <td className="px-4 py-2.5">
                  <button onClick={() => revoke(g)} aria-label={`Remove access for ${g.name}`} className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-slate-800 text-[10px] font-mono tracking-widest">
                    <Trash2 className="w-3.5 h-3.5" /> REMOVE
                  </button>
                </td>
              </tr>
            ))}
            {!rows.length && status === 'ready' && (
              <tr><td colSpan={5} className="px-4 py-8 text-center text-xs font-mono text-slate-500">No one has attendance-portal access yet.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// One event's certificate design: upload an image, place the name / event / Cosmos ID on it, preview, save.
// Participants' certificates are drawn on it with the same code (certificate.ts).
function CertificateTemplateEditor({ eventId, eventTitle, initialImage, onChanged, onClose }: {
  eventId: string; eventTitle: string; initialImage?: string; onChanged: () => void; onClose: () => void;
}) {
  const [image, setImage] = useState(initialImage ?? '');   // data URL of the template ('' = none)
  const [layout, setLayout] = useState<CertLayout>(DEFAULT_LAYOUT);
  const [saved, setSaved] = useState<{ image: string; layout: string } | null>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState('');
  const fileRef = React.useRef<HTMLInputElement>(null);

  useEffect(() => {
    fetchCertificateTemplate(eventId).then((t) => {
      if (t) {
        const l = cleanLayout(t.layout);
        setImage((cur) => cur || t.image);   // a picture just uploaded from the slot wins over the saved one
        setLayout(l);
        setSaved({ image: t.image, layout: JSON.stringify(l) });
      }
      setStatus('ready');
    }, () => setStatus('error'));
  }, [eventId]);

  // Live preview with sample details, drawn exactly as participants will get it.
  useEffect(() => {
    if (!image) { setPreview(''); return; }
    let stop = false;
    loadImg(image)
      .then((img) => drawOnTemplate(img, layout, { name: 'JOSEPH VIJAY' }))
      .then((cv) => { if (!stop) setPreview(cv.toDataURL('image/jpeg', 0.85)); }, () => { if (!stop) setPreview(''); });
    return () => { stop = true; };
  }, [image, layout]);

  const pick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    tell(null);
    try {
      setImage(await prepareTemplateImage(file));
    } catch (err) {
      tell({ ok: false, text: err instanceof Error && err.message !== 'image' ? err.message : 'Could not read that image.' });
    }
  };

  const setSpot = (key: keyof CertLayout, patch: Partial<TextSpot>) => setLayout((l) => ({ ...l, [key]: { ...l[key], ...patch } }));
  const dirty = !!image && (!saved || saved.image !== image || saved.layout !== JSON.stringify(layout));

  const save = async () => {
    setBusy(true);
    tell(null);
    try {
      await adminSaveCertificateTemplate(eventId, image, layout);
      setSaved({ image, layout: JSON.stringify(layout) });
      tell({ ok: true, text: `Saved. ${eventTitle} certificates use this design.` });
      onChanged();
    } catch (err) {
      tell({ ok: false, text: backendError(err) });
    } finally {
      setBusy(false);
    }
  };
  const remove = async () => {
    if (!(await ask('Remove this certificate?', `${eventTitle} goes back to the built-in COSMOS'27 design.`, 'Remove'))) return;
    setBusy(true);
    try {
      await adminDeleteCertificateTemplate(eventId);
      setImage('');
      setLayout(DEFAULT_LAYOUT);
      setSaved(null);
      tell({ ok: true, text: 'Removed. This event uses the built-in design.' });
      onChanged();
    } catch (err) {
      tell({ ok: false, text: backendError(err) });
    } finally {
      setBusy(false);
    }
  };

  const slider = (key: keyof CertLayout, field: 'x' | 'y' | 'size', name: string, min: number, max: number, step: number) => (
    <label className="block">
      <span className="flex justify-between text-[10px] font-mono tracking-widest text-slate-400"><span>{name}</span><span>{layout[key][field]}%</span></span>
      <input
        type="range" min={min} max={max} step={step} value={layout[key][field]}
        onChange={(e) => setSpot(key, { [field]: Number(e.target.value) })}
        className="w-full accent-amber-400"
        aria-label={`${LAYOUT_FIELDS.find((f) => f.key === key)!.label} ${name.toLowerCase()}`}
      />
    </label>
  );

  return (
    <section id="cert-editor" className="p-5 rounded-2xl bg-slate-900 border border-amber-500/40 space-y-4 scroll-mt-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="text-[10px] font-mono tracking-widest text-slate-400">CERTIFICATE DESIGN</div>
          <h2 className="text-2xl font-black tracking-wide uppercase text-slate-100">{eventTitle}</h2>
          <p className="text-xs text-slate-400 mt-1">
            Upload this event's certificate (PNG, JPG or WebP; leave the space for the participant's name blank), then place the name with the sliders.
          </p>
        </div>
        <button onClick={onClose} className="px-3 py-2 rounded-lg bg-slate-800 text-slate-300 hover:text-white text-xs font-mono">CLOSE</button>
      </div>
      {status === 'error' && <Note>Could not load the saved design. Check your connection, or re-run supabase/schema.sql if it was not run yet.</Note>}

      <div className="flex flex-wrap items-center gap-3">
        <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp" onChange={pick} className="hidden" />
        <button onClick={() => fileRef.current?.click()} disabled={busy || status === 'loading'} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-slate-800 text-slate-100 hover:text-white text-xs font-mono font-bold tracking-widest disabled:opacity-50">
          <Upload className="w-3.5 h-3.5" /> {image ? 'CHANGE IMAGE' : 'UPLOAD CERTIFICATE'}
        </button>
        {status === 'loading' && <span className="text-[11px] font-mono text-slate-500">Loading…</span>}
        {saved && !dirty && <span className="text-[11px] font-mono text-emerald-400">Saved</span>}
        {dirty && <span className="text-[11px] font-mono text-amber-300">Not saved yet</span>}
        {!saved && !image && status === 'ready' && <span className="text-[11px] font-mono text-slate-500">Nothing uploaded: built-in design in use</span>}
      </div>

      {image && (
        <div className="grid lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] gap-5">
          <div className="space-y-2">
            <p className={label}>PREVIEW · SAMPLE NAME</p>
            {preview
              ? <img src={preview} alt="Certificate preview with a sample name" className="w-full rounded-xl border border-slate-700 bg-white" />
              : <div className="aspect-[1.414] rounded-xl border border-slate-800 bg-slate-950 flex items-center justify-center text-xs font-mono text-slate-500">Drawing preview…</div>}
          </div>
          <div className="space-y-4">
            {LAYOUT_FIELDS.map(({ key, label: title }) => (
              <fieldset key={key} className="p-3 rounded-xl bg-slate-950 border border-slate-800 space-y-2">
                <legend className="px-1 text-[10px] font-mono font-bold tracking-widest text-amber-300">{title}</legend>
                <div className="flex items-center gap-4 text-xs text-slate-300">
                  <label className="inline-flex items-center gap-1.5"><input type="checkbox" checked={layout[key].bold} onChange={(e) => setSpot(key, { bold: e.target.checked })} /> Bold</label>
                  <label className="inline-flex items-center gap-1.5">Colour <input type="color" value={layout[key].color} onChange={(e) => setSpot(key, { color: e.target.value })} className="w-7 h-6 bg-transparent border-0 p-0" /></label>
                </div>
                {slider(key, 'y', 'UP / DOWN', 0, 100, 0.5)}
                {slider(key, 'x', 'LEFT / RIGHT', 0, 100, 0.5)}
                {slider(key, 'size', 'SIZE', 0.5, 15, 0.1)}
              </fieldset>
            ))}
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <button onClick={save} disabled={busy || !dirty} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-amber-400 text-black text-xs font-black tracking-widest disabled:opacity-50">
          <Save className="w-3.5 h-3.5" /> {busy ? 'SAVING…' : 'SAVE CERTIFICATE'}
        </button>
        {image && (
          <button onClick={() => setLayout(DEFAULT_LAYOUT)} disabled={busy} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-slate-800 text-slate-300 hover:text-white text-xs font-mono">
            <RotateCcw className="w-3.5 h-3.5" /> RESET POSITIONS
          </button>
        )}
        {saved && (
          <button onClick={remove} disabled={busy} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-slate-800 text-xs font-mono">
            <Trash2 className="w-3.5 h-3.5" /> REMOVE
          </button>
        )}
      </div>
    </section>
  );
}

/* =========================== CERTIFICATES ========================= */
// One upload slot per event of the fest. Picking a file in a slot opens that event's editor with it.
function CertificatesTab() {
  const events = HEROES.flatMap((h) => h.events.map((ev) => ({ id: ev.id, title: ev.title, arena: h.name, theme: h.theme })));
  const [saved, setSaved] = useState<Record<string, string>>({});   // event id -> updated_at
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [open, setOpen] = useState<{ id: string; image?: string; n: number } | null>(null);
  const load = () => adminCertificateTemplates().then(
    (rows) => { setSaved(Object.fromEntries(rows.map((r) => [r.event_id, r.updated_at]))); setStatus('ready'); },
    () => setStatus('error')
  );
  useEffect(() => { load(); }, []);
  useEffect(() => { if (open) document.getElementById('cert-editor')?.scrollIntoView({ behavior: 'smooth' }); }, [open?.n]);   // eslint-disable-line react-hooks/exhaustive-deps

  const upload = async (id: string, e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    tell(null);
    try {
      const image = await prepareTemplateImage(file);
      setOpen({ id, image, n: Date.now() });
    } catch (err) {
      tell({ ok: false, text: err instanceof Error && err.message !== 'image' ? err.message : 'Could not read that image.' });
    }
  };

  const done = events.filter((ev) => saved[ev.id]).length;
  const current = open && events.find((ev) => ev.id === open.id);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-2xl font-black tracking-wide uppercase text-slate-100">Event certificates</h2>
          <p className="text-xs text-slate-400 mt-1 max-w-3xl">
            Upload one certificate design per event. After a participant sends the feedback form, they get a PDF certificate for every
            event of their pass, drawn on that event's design. An event with no upload uses the built-in COSMOS'27 design.
          </p>
        </div>
        <div className="p-3 rounded-xl bg-slate-900 border border-slate-800 text-right">
          <div className={label}>UPLOADED</div>
          <div className="text-2xl font-black text-amber-400">{done} / {events.length}</div>
        </div>
      </div>
      {status === 'error' && <Note>Could not load the certificates. Check your connection, or re-run supabase/schema.sql if it was not run yet.</Note>}

      <div className="grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
        {events.map((ev, i) => {
          const has = !!saved[ev.id];
          const active = open?.id === ev.id;
          return (
            <div key={ev.id} className={`p-4 rounded-2xl bg-slate-900 border space-y-3 ${active ? 'border-amber-400' : has ? 'border-emerald-500/40' : 'border-dashed border-slate-700'}`}>
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-[10px] font-mono tracking-widest text-slate-500">#{i + 1} · {ev.arena}</div>
                  <div className="text-sm font-black tracking-wide text-slate-100 truncate">{ev.title}</div>
                </div>
                <span className={`shrink-0 px-2 py-0.5 rounded text-[10px] font-mono font-bold tracking-widest border ${has ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40' : 'bg-slate-800 text-slate-400 border-slate-700'}`}>
                  {status === 'loading' ? '…' : has ? 'UPLOADED' : 'EMPTY'}
                </span>
              </div>
              {has && <p className="text-[10px] font-mono text-slate-500">Updated {time(saved[ev.id])}</p>}
              <div className="flex gap-2">
                <label className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-slate-800 text-slate-100 hover:text-white text-[11px] font-mono font-bold tracking-widest cursor-pointer">
                  <Upload className="w-3.5 h-3.5" /> {has ? 'REPLACE' : 'UPLOAD'}
                  <input type="file" accept="image/png,image/jpeg,image/webp" onChange={(e) => upload(ev.id, e)} className="sr-only" aria-label={`Upload the ${ev.title} certificate`} />
                </label>
                {has && (
                  <button onClick={() => setOpen({ id: ev.id, n: Date.now() })} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-800 text-slate-300 hover:text-white text-[11px] font-mono font-bold tracking-widest">
                    <Eye className="w-3.5 h-3.5" /> EDIT
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {open && current && (
        <CertificateTemplateEditor
          key={`${open.id}-${open.n}`}
          eventId={open.id}
          eventTitle={current.title}
          initialImage={open.image}
          onChanged={load}
          onClose={() => setOpen(null)}
        />
      )}
    </div>
  );
}

/* ============================= FEEDBACK =========================== */
const RECOMMEND_LABEL = { yes: 'Yes', maybe: 'Maybe', no: 'No' } as const;
const stars = (n: number) => '★'.repeat(n) + '☆'.repeat(5 - n);

function FeedbackTab() {
  const [rows, setRows] = useState<FeedbackRow[]>([]);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [query, setQuery] = useState('');
  const [ratingFilter, setRatingFilter] = useState(0);
  const load = () => {
    setStatus('loading');
    adminListFeedback().then((r) => { setRows(r); setStatus('ready'); }, () => setStatus('error'));
  };
  useEffect(load, []);

  const q = query.trim().toLowerCase();
  const shown = rows.filter((r) =>
    (!ratingFilter || r.rating === ratingFilter) &&
    (!q || [r.optimus_id, r.name, r.email, r.college, r.liked, r.improve].some((v) => v?.toLowerCase().includes(q)))
  );
  const avg = rows.length ? rows.reduce((s, r) => s + r.rating, 0) / rows.length : 0;
  const yes = rows.filter((r) => r.recommend === 'yes').length;
  const counts = [5, 4, 3, 2, 1].map((n) => ({ n, c: rows.filter((r) => r.rating === n).length }));

  const exportCsv = () => {
    const head = ['Sent at', 'Cosmos ID', 'Name', 'Email', 'College', 'Passes', 'Events', 'Rating', 'Favourite event', 'Liked', 'Improve', 'Recommend'];
    const lines = shown.map((r) => [
      new Date(r.created_at).toLocaleString('en-IN'), r.optimus_id, r.name, r.email, r.college, r.passes.map(passName).join('; '),
      r.events.map(eventName).join('; '), r.rating, eventName(r.best_event), r.liked, r.improve, RECOMMEND_LABEL[r.recommend]
    ].map(csvCell).join(','));
    const blob = new Blob([[head.map(csvCell).join(','), ...lines].join('\n')], { type: 'text/csv' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `cosmos27-feedback-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  return (
    <div className="space-y-5">
      <p className="text-xs text-slate-400">Participants send this form before they get their certificates. Their Cosmos ID, name and pass are checked first.</p>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="p-4 rounded-xl bg-slate-900 border border-slate-800">
          <div className={label}>RESPONSES</div>
          <div className="text-2xl font-black">{rows.length}</div>
        </div>
        <div className="p-4 rounded-xl bg-slate-900 border border-slate-800">
          <div className={label}>AVERAGE RATING</div>
          <div className="text-2xl font-black text-amber-400">{rows.length ? avg.toFixed(1) : '—'}<span className="text-sm text-slate-500"> / 5</span></div>
        </div>
        <div className="p-4 rounded-xl bg-slate-900 border border-slate-800">
          <div className={label}>WOULD RECOMMEND</div>
          <div className="text-2xl font-black text-emerald-400">{rows.length ? Math.round((yes / rows.length) * 100) : 0}%</div>
        </div>
        <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 space-y-1">
          {counts.map(({ n, c }) => (
            <div key={n} className="flex items-center gap-2 text-[10px] font-mono text-slate-400">
              <span className="w-6">{n}★</span>
              <span className="flex-1 h-1.5 rounded bg-slate-800 overflow-hidden"><span className="block h-full bg-amber-400" style={{ width: `${rows.length ? (c / rows.length) * 100 : 0}%` }} /></span>
              <span className="w-6 text-right">{c}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search ID, name, email, college, answers" className={`${input} pl-9`} />
        </div>
        <Choose label="Filter by rating" value={ratingFilter} onChange={setRatingFilter} className="sm:!w-44"
          options={[{ value: 0, label: 'All ratings' }, ...[5, 4, 3, 2, 1].map((n) => ({ value: n, label: `${n} star${n === 1 ? '' : 's'}` }))]} />
        <button onClick={load} className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-slate-800 text-slate-300 hover:text-white text-xs font-mono">
          <RotateCcw className="w-3.5 h-3.5" /> REFRESH
        </button>
        <button onClick={exportCsv} disabled={!shown.length} className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-amber-400 text-black text-xs font-black tracking-widest disabled:opacity-50">
          <Download className="w-3.5 h-3.5" /> CSV
        </button>
      </div>
      {status === 'error' && <Note>Could not load the feedback. Check your connection, or re-run supabase/schema.sql if it was not run yet.</Note>}
      {status === 'loading' && <p className="text-xs font-mono text-slate-500">Loading feedback…</p>}

      <div className="grid lg:grid-cols-2 gap-3">
        {shown.map((r) => (
          <article key={r.optimus_id} className="p-4 rounded-2xl bg-slate-900 border border-slate-800 space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="font-black tracking-wide text-slate-100 truncate">{r.name}</div>
                <div className="text-[11px] font-mono text-slate-400">{r.optimus_id} · {r.college}</div>
                <div className="text-[10px] font-mono text-slate-500 truncate">{r.passes.map(passName).join(' + ')} · {time(r.created_at)}</div>
              </div>
              <div className="shrink-0 text-right">
                <div className="text-amber-400 tracking-widest" aria-label={`${r.rating} out of 5`}>{stars(r.rating)}</div>
                <div className={`text-[10px] font-mono tracking-widest ${r.recommend === 'yes' ? 'text-emerald-400' : r.recommend === 'no' ? 'text-rose-400' : 'text-slate-400'}`}>
                  RECOMMEND: {RECOMMEND_LABEL[r.recommend].toUpperCase()}
                </div>
              </div>
            </div>
            {r.best_event && <p className="text-xs text-slate-300"><span className={label + ' inline'}>FAVOURITE EVENT </span>{eventName(r.best_event)}</p>}
            {r.liked && <div><div className={label}>WHAT THEY LIKED</div><p className="text-sm text-slate-200 whitespace-pre-wrap break-words">{r.liked}</p></div>}
            {r.improve && <div><div className={label}>WHAT TO IMPROVE</div><p className="text-sm text-slate-200 whitespace-pre-wrap break-words">{r.improve}</p></div>}
            <p className="text-[10px] font-mono text-slate-500">Certificates: {r.events.map(eventName).join(', ') || '—'}</p>
          </article>
        ))}
      </div>
      {status === 'ready' && !shown.length && (
        <p className="py-10 text-center text-slate-500 text-sm">No feedback{q || ratingFilter ? ' matches these filters' : ' yet'}.</p>
      )}
    </div>
  );
}

/* =========================== FOOD SURVEY =========================== */
// Answers to the Food page's survey: who will take the hackathon food token (only for counting).
function FoodSurveyPanel() {
  const [rows, setRows] = useState<FoodRow[]>([]);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [onlyNeed, setOnlyNeed] = useState(true);
  const load = () => {
    setStatus('loading');
    adminListFood().then((r) => { setRows(r); setStatus('ready'); }, () => setStatus('error'));
  };
  useEffect(load, []);
  const need = rows.filter((r) => r.need);
  const needHack = need.filter((r) => r.passes.includes('hackathon'));
  const shown = onlyNeed ? need : rows;
  const exportCsv = () => {
    const head = ['Answered at', 'Cosmos ID', 'Name', 'Phone', 'Email', 'College', 'Passes', 'Needs food'];
    const lines = shown.map((r) => [new Date(r.updated_at).toLocaleString('en-IN'), r.optimus_id, r.name, r.phone, r.email, r.college,
      r.passes.map(passName).join('; '), r.need ? 'Yes' : 'No'].map(csvCell).join(','));
    const blob = new Blob([[head.map(csvCell).join(','), ...lines].join('\n')], { type: 'text/csv' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `cosmos27-food-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  };
  return (
    <div className="space-y-4">
      <h2 className="text-2xl font-black tracking-wide uppercase text-slate-100">Food survey</h2>
      <p className="text-xs text-slate-400">Counts who will take the hackathon food token (₹100, paid at the hackathon venue). Participants answer on the site's Food page with their Cosmos ID and name, and can change it.</p>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="p-4 rounded-xl bg-slate-900 border border-slate-800"><div className={label}>ANSWERS</div><div className="text-2xl font-black">{rows.length}</div></div>
        <div className="p-4 rounded-xl bg-slate-900 border border-slate-800"><div className={label}>NEED FOOD</div><div className="text-2xl font-black text-amber-400">{need.length}</div></div>
        <div className="p-4 rounded-xl bg-slate-900 border border-slate-800"><div className={label}>… WITH A HACKATHON PASS</div><div className="text-2xl font-black">{needHack.length}</div></div>
        <div className="p-4 rounded-xl bg-slate-900 border border-slate-800"><div className={label}>DO NOT NEED</div><div className="text-2xl font-black">{rows.length - need.length}</div></div>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <label className="inline-flex items-center gap-2 text-xs text-slate-300 px-2"><input type="checkbox" checked={onlyNeed} onChange={(e) => setOnlyNeed(e.target.checked)} /> Only those who need food</label>
        <span className="flex-1" />
        <button onClick={load} className="inline-flex items-center gap-1.5 px-3 py-2.5 rounded-lg bg-slate-800 text-slate-300 hover:text-white text-xs font-mono"><RotateCcw className="w-3.5 h-3.5" /> REFRESH</button>
        <button onClick={exportCsv} disabled={!shown.length} className="inline-flex items-center gap-1.5 px-3 py-2.5 rounded-lg bg-amber-400 text-black text-xs font-black tracking-widest disabled:opacity-50"><Download className="w-3.5 h-3.5" /> CSV</button>
      </div>
      {status === 'loading' && <p className="text-sm font-mono text-slate-500">Loading…</p>}
      {status === 'error' && <Note>Could not load the answers.</Note>}
      {status === 'ready' && (
        <div className="rounded-2xl bg-slate-900 border border-slate-800 overflow-x-auto">
          <table className="w-full text-sm">
            <thead><tr className="text-left text-[10px] font-mono tracking-widest">
              <th className="px-4 py-2.5">COSMOS ID</th><th className="px-4 py-2.5">NAME</th><th className="px-4 py-2.5">PHONE</th><th className="px-4 py-2.5">COLLEGE</th>
              <th className="px-4 py-2.5">PASS</th><th className="px-4 py-2.5">FOOD?</th><th className="px-4 py-2.5">ANSWERED</th>
            </tr></thead>
            <tbody>
              {shown.map((r) => (
                <tr key={r.optimus_id} className="border-t border-slate-800 align-top">
                  <td className="px-4 py-2.5 font-mono text-amber-300 whitespace-nowrap">{r.optimus_id}</td>
                  <td className="px-4 py-2.5 text-slate-100">{r.name}</td>
                  <td className="px-4 py-2.5 font-mono whitespace-nowrap">{r.phone}</td>
                  <td className="px-4 py-2.5 text-slate-300">{r.college}</td>
                  <td className="px-4 py-2.5 text-xs text-slate-300">{r.passes.map(passName).join(', ') || '—'}</td>
                  <td className={`px-4 py-2.5 font-bold ${r.need ? 'text-emerald-400' : 'text-slate-500'}`}>{r.need ? 'YES' : 'NO'}</td>
                  <td className="px-4 py-2.5 text-xs text-slate-400 whitespace-nowrap">{new Date(r.updated_at).toLocaleString('en-IN')}</td>
                </tr>
              ))}
              {!shown.length && <tr><td colSpan={7} className="px-4 py-8 text-center text-slate-500 text-sm">{rows.length ? 'Nobody has said yes yet.' : 'No answers yet.'}</td></tr>}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

/* =========================== VIEWING TIME ========================== */
// How long normal users had the site open and in use (viewTime.ts). Admins and other staff accounts are not counted.
function ViewTimeTab() {
  const [data, setData] = useState<ViewTime | null>(null);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const load = () => { setError(''); adminViewTime().then(setData, (e) => setError(backendError(e))); };
  useEffect(load, []);
  const q = query.trim().toLowerCase();
  const shown = (data?.people ?? []).filter((p) => !q || [p.name, p.optimus_id, p.email, p.college].some((v) => v?.toLowerCase().includes(q)));
  const box = (title: string, value: string) => (
    <div className="p-4 rounded-xl bg-slate-900 border border-slate-800"><div className={label}>{title}</div><div className="text-2xl font-black">{value}</div></div>
  );
  const th = 'px-4 py-2.5', td = 'px-4 py-2.5 whitespace-nowrap';
  return (
    <div className="space-y-4">
      <h2 className="text-2xl font-black tracking-wide uppercase text-slate-100">Viewing time</h2>
      <p className="text-xs text-slate-400">How long normal users had the site on screen and in use. Admin and coordinator accounts are not counted. Counting starts from the day this was added.</p>
      {error && <Note>{error}</Note>}
      {!data && !error && <p className="text-sm font-mono text-slate-500">Loading…</p>}
      {data && (<>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {box('TOTAL', timeText(data.seconds))}
          {box('TODAY', timeText(data.today))}
          {box('AVERAGE PER VISITOR', timeText(data.visitors ? data.seconds / data.visitors : 0))}
          {box('NOT SIGNED IN', `${timeText(data.guests.seconds)} · ${data.guests.visitors.toLocaleString('en-IN')} ${data.guests.visitors === 1 ? 'visitor' : 'visitors'}`)}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search name, Cosmos ID, email or college" aria-label="Search people" className={`${input} sm:max-w-md`} />
          <span className="flex-1" />
          <button onClick={load} className="inline-flex items-center gap-1.5 px-3 py-2.5 rounded-lg bg-slate-800 text-slate-300 hover:text-white text-xs font-mono"><RotateCcw className="w-3.5 h-3.5" /> REFRESH</button>
        </div>
        <div className="rounded-2xl bg-slate-900 border border-slate-800 overflow-x-auto">
          <table className="w-full text-sm">
            <thead><tr className="text-left text-[10px] font-mono tracking-widest">
              <th className={th}>NAME</th><th className={th}>COSMOS ID</th><th className={th}>COLLEGE</th><th className={th}>TOTAL TIME</th><th className={th}>TODAY</th><th className={th}>LAST SEEN</th>
            </tr></thead>
            <tbody>
              {shown.map((p) => (
                <tr key={p.email} className="border-t border-slate-800 align-top">
                  <td className="px-4 py-2.5 text-slate-100">{p.name ?? 'No Cosmos ID yet'}<div className="text-xs text-slate-400">{p.email}</div></td>
                  <td className={`${td} font-mono text-amber-300`}>{p.optimus_id ?? '—'}</td>
                  <td className="px-4 py-2.5 text-slate-300">{p.college ?? '—'}</td>
                  <td className={`${td} font-bold text-slate-100`}>{timeText(p.seconds)}</td>
                  <td className={`${td} text-slate-300`}>{timeText(p.today)}</td>
                  <td className={`${td} text-xs text-slate-400`}>{new Date(p.last_at).toLocaleString('en-IN')}</td>
                </tr>
              ))}
              {!shown.length && <tr><td colSpan={6} className="px-4 py-8 text-center text-slate-500 text-sm">{data.people.length ? 'Nobody matches this search.' : 'No signed-in users yet.'}</td></tr>}
            </tbody>
          </table>
        </div>
        {data.days.length > 0 && (
          <div className="rounded-2xl bg-slate-900 border border-slate-800 overflow-x-auto">
            <table className="w-full text-sm">
              <thead><tr className="text-left text-[10px] font-mono tracking-widest"><th className={th}>DAY</th><th className={th}>TIME</th><th className={th}>VISITORS</th></tr></thead>
              <tbody>{data.days.map((d) => (
                <tr key={d.day} className="border-t border-slate-800">
                  <td className={td}>{new Date(d.day + 'T00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</td>
                  <td className={`${td} font-bold text-slate-100`}>{timeText(d.seconds)}</td><td className={td}>{d.visitors.toLocaleString('en-IN')}</td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        )}
      </>)}
    </div>
  );
}

/* ========================== SITE SWITCHES ========================= */
// Maintenance mode (visitors see "under maintenance, come back tomorrow" while the team works on the site) and
// closing registrations, one switch for the hackathon and one for all the other events. Each asks before it closes.
const REG_NAME: Record<SiteFlag, string> = { maintenance: '', registrations_closed: 'Registrations', hackathon_closed: 'Hackathon registrations', events_closed: 'Event registrations' };
function SiteSwitches() {
  const [st, setSt] = useState<SiteStatus | null>(null);
  const [asking, setAsk] = useState<'' | 'maintenance-on' | SiteFlag>('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [preview, setPreview] = useState(false);
  useEffect(() => {
    if (!preview) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setPreview(false); };
    window.addEventListener('keydown', onKey);
    return () => { window.removeEventListener('keydown', onKey); };
  }, [preview]);
  useEffect(() => { fetchSiteStatus().then(setSt, () => setErr('Could not read the site switches.')); }, []);
  const flip = async (flag: SiteFlag, on: boolean) => {
    setBusy(true);
    try {
      setSt(await adminSetSiteFlag(flag, on)); setAsk('');
      tell({ ok: true, text: flag === 'maintenance' ? (on ? 'Maintenance mode is on. Open pages get a 1-minute warning, then close.' : 'Maintenance mode is off. The site is open again.') : `${REG_NAME[flag]} are ${on ? 'closed' : 'open'}. Open pages change within about 15 seconds.` });
    } catch (e) { tell({ ok: false, text: backendError(e) }); }
    finally { setBusy(false); }
  };
  // a database that has not run the newest schema.sql has one switch for both
  const regs: { flag: SiteFlag; name: string; open: boolean }[] = !st ? [] : st.hackathon_open === undefined
    ? [{ flag: 'registrations_closed', name: 'All registrations', open: st.registrations_open }]
    : [{ flag: 'hackathon_closed', name: 'Hackathon', open: st.hackathon_open }, { flag: 'events_closed', name: 'Other events', open: !!st.events_open }];
  const card = 'p-4 rounded-xl bg-slate-900 border border-slate-800 flex flex-col gap-3';
  // the state in words; the button below each one changes it
  const state = (word: string, tone: string) => <b className="adm-state" style={{ ['--t' as string]: tone }}>{word}</b>;
  return (
    <div className="mb-6 space-y-2">
      <div className="grid sm:grid-cols-2 gap-3">
        {/* maintenance */}
        <div className={card}>
          <div className="flex items-center justify-between gap-3">
            <span className={label + ' !mb-0'}>MAINTENANCE MODE</span>
            {st && state(st.maintenance ? 'On' : 'Off', st.maintenance ? '#f5b942' : '#aab2c5')}
          </div>
          <p className="text-xs text-slate-400">While it is on, visitors see "Under maintenance, please come back tomorrow" instead of the site. People who have the site open get a 1-minute warning first, and anyone paying can finish. This panel, the scanner and your own view of the site keep working.</p>
          <button type="button" onClick={() => setPreview(true)} className="self-start inline-flex items-center gap-1.5 text-[11px] font-mono font-bold tracking-widest text-cyan-300 hover:text-white"><Eye className="w-3.5 h-3.5" /> PREVIEW THE MAINTENANCE PAGE</button>
          {st && (asking === 'maintenance-on' ? (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs text-amber-300 font-bold">Turn on maintenance? Visitors get a 1-minute warning, then the site closes.</span>
              <button disabled={busy} onClick={() => flip('maintenance', true)} className="px-3 py-2 rounded-lg bg-amber-400 text-black text-xs font-black tracking-widest disabled:opacity-60">YES, TURN ON</button>
              <button disabled={busy} onClick={() => setAsk('')} className="px-3 py-2 rounded-lg bg-slate-800 text-slate-300 text-xs font-mono">CANCEL</button>
            </div>
          ) : st.maintenance ? (
            <button disabled={busy} onClick={() => flip('maintenance', false)} className="self-start px-4 py-2.5 rounded-lg bg-amber-400 text-black text-xs font-black tracking-widest disabled:opacity-60">{busy ? 'SAVING…' : 'TURN OFF MAINTENANCE'}</button>
          ) : (
            <button disabled={busy} onClick={() => setAsk('maintenance-on')} className="self-start px-4 py-2.5 rounded-lg bg-slate-800 text-slate-200 hover:text-white text-xs font-mono font-bold tracking-widest disabled:opacity-60">TURN ON MAINTENANCE</button>
          ))}
        </div>
        {/* registrations */}
        <div className={card}>
          <span className={label + ' !mb-0'}>REGISTRATIONS</span>
          <p className="text-xs text-slate-400">Closing stops new registrations: pages that are open change by themselves within about 15 seconds, and the server refuses new ones. Passes already booked are not affected. Anyone already registering can finish: 15 minutes for the form, 30 for the payment.</p>
          {regs.map((r) => (
            <div key={r.flag} className="flex flex-col items-start gap-2.5 pt-3 border-t border-slate-800">
              <span className="flex items-center gap-3 text-sm font-bold text-slate-100">{r.name} {state(r.open ? 'Open' : 'Closed', r.open ? '#4fd68d' : '#ff8d9c')}</span>
              {asking === r.flag ? (
                <span className="flex flex-wrap items-center gap-2">
                  <span className="text-xs text-amber-300 font-bold">Close {REG_NAME[r.flag].toLowerCase()}?</span>
                  <button disabled={busy} onClick={() => flip(r.flag, true)} className="px-3 py-2 rounded-lg bg-rose-600 text-white text-xs font-black tracking-widest disabled:opacity-60">YES, CLOSE</button>
                  <button disabled={busy} onClick={() => setAsk('')} className="px-3 py-2 rounded-lg bg-slate-800 text-slate-300 text-xs font-mono">CANCEL</button>
                </span>
              ) : r.open ? (
                <button disabled={busy} onClick={() => setAsk(r.flag)} className="px-4 py-2.5 rounded-lg bg-slate-800 text-slate-200 hover:text-white text-xs font-mono font-bold tracking-widest disabled:opacity-60">CLOSE {r.name.toUpperCase()}</button>
              ) : (
                <button disabled={busy} onClick={() => flip(r.flag, false)} className="px-4 py-2.5 rounded-lg bg-amber-400 text-black text-xs font-black tracking-widest disabled:opacity-60">REOPEN {r.name.toUpperCase()}</button>
              )}
            </div>
          ))}
        </div>
      </div>
      {err && <Note>{err}</Note>}
      {preview && (
        <div role="dialog" aria-modal="true" aria-label="Maintenance page preview" className="fixed inset-0 z-[60] overflow-hidden">
          <Maintenance />
          <button type="button" autoFocus onClick={() => setPreview(false)} className="fixed top-4 right-4 key-sm"><X aria-hidden="true" /> Close preview</button>
        </div>
      )}
    </div>
  );
}

const TABS = [
  { id: 'registrations', label: 'REGISTRATIONS', icon: Users },
  { id: 'payments', label: 'PAYMENTS', icon: IndianRupee },
  { id: 'attendance', label: 'ATTENDANCE', icon: UserCheck },
  { id: 'viewtime', label: 'VIEWING TIME', icon: Clock },
  { id: 'permissions', label: 'PERMISSIONS', icon: KeyRound },
  { id: 'events', label: 'EVENTS', icon: Calendar },
  { id: 'certificates', label: 'CERTIFICATES', icon: Award },
  { id: 'feedback', label: 'FEEDBACK', icon: MessageSquare },
  { id: 'guests', label: 'GUESTS & SPONSORS', icon: Star },
  { id: 'gallery', label: 'GALLERY', icon: Images },
  { id: 'food', label: 'FOOD', icon: UtensilsCrossed },
  { id: 'announcements', label: 'ANNOUNCEMENTS', icon: Megaphone }
] as const;

export default function AdminPage() {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [ready, setReady] = useState(!BACKEND_ENABLED);
  const [tab, setTab] = useState<(typeof TABS)[number]['id']>('registrations');

  useEffect(() => {
    document.title = "Admin · COSMOS'27";
    document.getElementById('splash')?.remove();
    markEntered();   // later loads in this tab show the short loading cover
  }, []);
  useEffect(() => watchUser((u) => { setUser(u); setReady(true); }), []);
  // There is no sign-in here: signed out, the address opens the site (main.tsx), and signing out goes there too.
  // Admins sign in on My Pass; what an account may see is decided by the server (row-level security, supabase/schema.sql).
  useEffect(() => { if (BACKEND_ENABLED && ready && !user) openSite(); }, [ready, user]);
  // The server's answer: attendance-portal accounts are never admins, whatever their e-mail.
  const [access, setAccess] = useState<'checking' | 'admin' | 'scanner' | 'no' | 'error'>('checking');
  const [superAdmin, setSuperAdmin] = useState(false);
  // Keyed on the account, not the user object: sign-in sends a fresh object on every token refresh (about
  // hourly, and when the tab is reopened), and re-checking then would blank the panel and lose unsaved input.
  const uid = user?.uid;
  // an admin in this tab sees the real site even while maintenance mode is on
  useEffect(() => { if (access === 'admin') markStaffView(); }, [access]);
  useEffect(() => {
    setAccess('checking');
    if (!uid) return;
    let stale = false;
    fetchMyAccess().then(
      (a) => { if (!stale) { setAccess(a.scanner ? 'scanner' : a.admin ? 'admin' : 'no'); setSuperAdmin(a.superAdmin); } },
      () => { if (!stale) setAccess('error'); }
    );
    return () => { stale = true; };
  }, [uid]);

  if (!BACKEND_ENABLED) {
    return (
      <Shell>
        <div className="max-w-md mx-auto mt-16 p-6 rounded-2xl bg-slate-900 border border-slate-800 space-y-3 text-sm text-slate-400">
          <h1 className="text-lg font-black tracking-wide uppercase text-slate-100">Admin not configured</h1>
          <p>The admin panel needs the Supabase backend. Add the <code className="text-amber-400">VITE_SUPABASE_*</code> values (see <code className="text-amber-400">README-SUPABASE.md</code>) and rebuild.</p>
        </div>
      </Shell>
    );
  }
  if (!ready) return <Shell><p className="text-center mt-16 text-sm font-mono text-slate-500">Checking sign-in…</p></Shell>;
  if (!user) return null;   // on the way to the site (the effect above)
  if (access === 'checking') {
    return <Shell><p className="text-center mt-16 text-sm font-mono text-slate-500">Checking your access…</p></Shell>;
  }
  if (access === 'error') {
    return (
      <Shell onSignOut={() => signOutUser()}>
        <Note className="max-w-md mx-auto mt-16">Could not check your access. Check your connection and reload the page.</Note>
      </Shell>
    );
  }
  if (access !== 'admin') {
    const scanner = access === 'scanner';
    return (
      <Shell onSignOut={() => signOutUser()}>
        <div className="max-w-md mx-auto mt-16 p-6 rounded-2xl bg-slate-900 border border-rose-500/40 space-y-2 text-sm text-slate-300">
          <h1 className="text-lg font-black tracking-wide uppercase text-slate-100">Not an admin account</h1>
          {scanner
            ? <p><span className="font-mono">{user.email}</span> has attendance-portal access, which cannot be combined with the admin panel. Use the <a
                href={`${import.meta.env.BASE_URL}#scan`}
                onClick={(e) => { e.preventDefault(); openStaffPage('#scan'); }}
                className="text-amber-400 underline"
              >attendance portal</a> instead.</p>
            : <p><span className="font-mono">{user.email}</span> is not on the organisers' list. Sign out and use an admin Google account.</p>}
        </div>
      </Shell>
    );
  }

  return (
    <Shell>
      <SiteSwitches />
      <VisitorStats />
      <nav className="adm-tabs flex flex-wrap gap-2 mb-6">
        {TABS.map(({ id, label: l, icon: Icon }) => (
          <button
            key={id}
            onClick={() => setTab(id)}
            aria-pressed={tab === id}
            className={`inline-flex items-center gap-2 px-4 py-2.5 text-xs font-mono font-bold tracking-widest border whitespace-nowrap ${tab === id ? 'border-transparent' : 'border-slate-800 text-slate-400 hover:text-white'}`}
          >
            <Icon className="w-4 h-4" /> {l}
          </button>
        ))}
      </nav>
      {tab === 'registrations' && <RegistrationsTab />}
      {tab === 'payments' && <PaymentsTab />}
      {tab === 'attendance' && <AttendanceTab />}
      {tab === 'viewtime' && <ViewTimeTab />}
      {tab === 'permissions' && <PermissionsTab />}
      {tab === 'events' && <EventsTab superAdmin={superAdmin} />}
      {tab === 'certificates' && <CertificatesTab />}
      {tab === 'feedback' && <FeedbackTab />}
      {tab === 'guests' && <GuestsSponsorsTab />}
      {tab === 'gallery' && <GalleryTab />}
      {tab === 'food' && <FoodSurveyPanel />}
      {tab === 'announcements' && <AnnouncementsTab />}
    </Shell>
  );
}
