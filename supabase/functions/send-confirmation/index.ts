/* Supabase Edge Function "send-confirmation": e-mails everyone on an approved registration their pass, events and QR.
   The admin panel calls it after Approve (src/PaymentsTab.tsx). It has no rights of its own: it asks the database with
   the caller's sign-in, and admin_confirmation (schema.sql) answers admins only, so "Verify JWT" can be off.
   Secrets (Supabase > Edge Functions > Secrets): GMAIL_USER, GMAIL_APP_PASSWORD. Optional: SITE_URL. */
import nodemailer from 'npm:nodemailer@6.9.16';
import QRCode from 'npm:qrcode@1.5.4';

type Person = { user_id: string; name: string; email: string; optimus_id: string; token: string; leader: boolean; sent: boolean;
  events: { title: string; kind: string; day: number }[] };
type Confirmation = { pass: string; day: number | null; team_name: string | null; amount: number; utr: string; people: Person[] };

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS'
};
const reply = (body: unknown) => new Response(JSON.stringify(body), { headers: { ...cors, 'Content-Type': 'application/json' } });
const esc = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

const PASS: Record<string, string> = { hackathon: 'Hackathon Pass', exclusive: 'Exclusive Pass', twoday: 'Two-Day Pass', oneday: 'One-Day Pass' };
const DAY = ['Thursday, Feb 11', 'Friday, Feb 12'];
// The published timetable (App.tsx, EVENT_DAY_SCHEDULE and HACKATHON_SCHEDULE).
const TIME: Record<string, string> = { hackathon: '10:30 AM', presentation: '10:00 AM', workshop: '11:30 AM', nontech: '2:00 PM' };
const ORDER = ['hackathon', 'presentation', 'workshop', 'nontech'];

export const buildEmail = (c: Confirmation, p: Person, site: string) => {
  const pass = (PASS[c.pass] ?? c.pass) + (c.pass === 'oneday' && c.day != null ? ` (Feb ${11 + c.day})` : '');
  const events = [...p.events].sort((a, b) => a.day - b.day || ORDER.indexOf(a.kind) - ORDER.indexOf(b.kind));
  const facts: [string, string][] = [['Name', p.name], ['Cosmos ID', p.optimus_id], ['Pass', pass]];
  if (c.team_name) facts.push(['Team', c.team_name]);
  if (p.leader) facts.push(['Amount paid', `₹${c.amount.toLocaleString('en-IN')}`], ['UPI reference number', c.utr]);
  const days = [0, 1].filter((d) => events.some((e) => e.day === d));
  const cell = 'padding:7px 0;border-bottom:1px solid #e6e8f2;font-size:15px;';
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head><body style="margin:0;padding:0;background:#eef0f7;">
<div style="display:none;max-height:0;overflow:hidden;">Your ${esc(pass)} is confirmed. Your entry QR and events are inside.</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#eef0f7;"><tr><td align="center" style="padding:24px 12px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:14px;overflow:hidden;font-family:Arial,Helvetica,sans-serif;color:#14122b;">
<tr><td style="background:#0b0a1f;padding:26px 28px;color:#ffffff;"><div style="font-size:24px;font-weight:bold;">COSMOS'27</div>
<div style="font-size:14px;color:#c3cdf2;padding-top:4px;">Department of Computer Science and Engineering, KPR Institute of Engineering and Technology</div></td></tr>
<tr><td style="padding:26px 28px 8px;"><h1 style="margin:0 0 10px;font-size:22px;">Your registration is confirmed</h1>
<p style="margin:0;font-size:15px;line-height:1.55;">Hi ${esc(p.name)}, ${c.team_name && !p.leader ? "your team's" : 'your'} payment has been checked and approved. See you at COSMOS'27 on Feb 11 and 12, 2027.</p></td></tr>
<tr><td align="center" style="padding:18px 28px;"><img src="cid:entry-qr" width="220" height="220" alt="Your entry QR code. If it does not show, open the attached picture." style="display:block;border:1px solid #d9dcec;border-radius:10px;" />
<div style="font-size:18px;font-weight:bold;padding-top:10px;">${esc(p.optimus_id)}</div>
<div style="font-size:14px;color:#4a4866;padding-top:4px;">Show this QR at the gate and at each event. It is yours alone, so please do not share it.</div></td></tr>
<tr><td style="padding:8px 28px;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0">${facts.map(([k, v]) =>
    `<tr><td style="${cell}color:#5d5b78;">${esc(k)}</td><td align="right" style="${cell}font-weight:bold;">${esc(v)}</td></tr>`).join('')}</table></td></tr>
<tr><td style="padding:18px 28px 8px;"><h2 style="margin:0;font-size:17px;">Your events</h2>${days.map((d) =>
    `<h3 style="margin:14px 0 2px;font-size:14px;color:#4b3fb5;">${DAY[d]}</h3><table role="presentation" width="100%" cellpadding="0" cellspacing="0">${events.filter((e) => e.day === d).map((e) =>
      `<tr><td style="${cell}">${esc(e.title)}</td><td align="right" style="${cell}color:#5d5b78;">${TIME[e.kind] ?? ''}</td></tr>`).join('')}</table>`).join('')}</td></tr>
<tr><td style="padding:18px 28px 28px;"><p style="margin:0 0 16px;font-size:14px;line-height:1.55;color:#4a4866;">Venue: KPR Institute of Engineering and Technology, Coimbatore. Timings may change, so check the website before you come.</p>
<a href="${esc(site)}/#mypass" style="display:inline-block;background:#4b3fb5;color:#ffffff;text-decoration:none;font-weight:bold;font-size:15px;padding:12px 22px;border-radius:9px;">Open My Pass</a></td></tr>
</table></td></tr></table></body></html>`;
  const text = [`Hi ${p.name},`, '', `Your COSMOS'27 registration is confirmed.`, '', ...facts.map(([k, v]) => `${k}: ${v}`), '', 'Your events:',
    ...events.map((e) => `- ${DAY[e.day]}, ${TIME[e.kind] ?? ''}: ${e.title}`), '', 'Your entry QR is attached. Show it at the gate and at each event, and do not share it.',
    'Venue: KPR Institute of Engineering and Technology, Coimbatore.', `My Pass: ${site}/#mypass`].join('\n');
  return { subject: `COSMOS'27: your registration is confirmed (${p.optimus_id})`, html, text };
};

export const handle = async (req: Request): Promise<Response> => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  try {
    const { id, again } = await req.json();
    const db = async (fn: string, args: Record<string, unknown>) => {
      const r = await fetch(`${Deno.env.get('SUPABASE_URL')}/rest/v1/rpc/${fn}`, {
        method: 'POST', body: JSON.stringify(args),
        headers: { 'Content-Type': 'application/json', Authorization: req.headers.get('authorization') ?? '',
          apikey: req.headers.get('apikey') ?? Deno.env.get('SUPABASE_ANON_KEY') ?? '' }
      });
      const out = await r.json().catch(() => null);
      if (!r.ok) throw new Error(out?.message ?? 'The database did not answer.');
      return out;
    };
    const c: Confirmation = await db('admin_confirmation', { p_id: id });   // refuses anyone who is not an admin
    const user = Deno.env.get('GMAIL_USER'), pass = Deno.env.get('GMAIL_APP_PASSWORD')?.replace(/\s/g, '');
    if (!user || !pass) return reply({ error: 'The Gmail account is not set up in Supabase yet.' });
    const site = (Deno.env.get('SITE_URL') ?? 'https://cosmos27.vercel.app').replace(/\/+$/, '');
    const mail = nodemailer.createTransport({ host: 'smtp.gmail.com', port: 465, secure: true, auth: { user, pass },
      connectionTimeout: 15000, greetingTimeout: 15000, socketTimeout: 30000 });
    const sent: string[] = [], failed: string[] = [];
    // a second press sends only to those it did not reach; "again" sends to everyone
    for (const p of c.people.filter((x) => again === true || !x.sent)) {
      try {
        const qr = await QRCode.toBuffer(p.token, { width: 480, margin: 2, errorCorrectionLevel: 'M' });
        await mail.sendMail({ from: { name: "COSMOS'27", address: user }, to: p.email, ...buildEmail(c, p, site),
          attachments: [{ filename: `COSMOS27-${p.optimus_id}.png`, content: qr, contentType: 'image/png', cid: 'entry-qr' }] });
        sent.push(p.email);
      } catch (e) {
        console.error('mail not sent', (e as { code?: string }).code ?? 'unknown');   // no address or password in the log
        failed.push(p.email);
        if ((e as { code?: string }).code === 'EAUTH') return reply({ sent, failed, error: 'Gmail refused the sign-in. Check GMAIL_USER and GMAIL_APP_PASSWORD in Supabase.' });
        continue;
      }
      await db('admin_confirmation_sent', { p_id: id, p_user: p.user_id }).catch(() => {});   // it went out: a failed note must not count as a failed e-mail
    }
    return reply({ sent, failed });
  } catch (e) {
    return reply({ error: e instanceof Error ? e.message : 'The email could not be sent.' });
  }
};

Deno.serve(handle);
