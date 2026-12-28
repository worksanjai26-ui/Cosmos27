import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type ChangeEvent, type InputHTMLAttributes, type KeyboardEvent } from 'react';

/* ---- Messages in the site's own style (instead of the browser's alert box) ---- */
let box: HTMLDivElement | null = null, timer = 0;
/** Shows a message at the top of the page. It leaves by itself, or with its Close button or Esc. */
export function notify(message: string) {
  box?.remove(); clearTimeout(timer);
  const el = document.createElement('div');
  el.className = 'czn'; el.setAttribute('role', 'alert');
  const mark = document.createElement('span'); mark.className = 'czn-mark'; mark.textContent = '!'; mark.setAttribute('aria-hidden', 'true');
  const text = document.createElement('p'); text.textContent = message;
  const x = document.createElement('button'); x.type = 'button'; x.textContent = 'Close';
  const key = (e: globalThis.KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); close(); } };
  const close = () => {
    clearTimeout(timer); window.removeEventListener('keydown', key, true);
    el.classList.add('is-out'); window.setTimeout(() => el.remove(), 220);
    if (box === el) box = null;
  };
  x.onclick = close;
  window.addEventListener('keydown', key, true);
  el.append(mark, text, x); document.body.append(el); box = el;
  timer = window.setTimeout(close, Math.max(5000, message.length * 75));
}

/* ---- Staff pages: a short message at the bottom of the screen, and a yes / no question ---- */
export type Told = { ok: boolean; text: string };
let bar: HTMLDivElement | null = null, barTimer = 0;
/** Says what just happened at the bottom of the screen, then leaves by itself. `null` takes the message away. */
export function tell(m: Told | null) {
  clearTimeout(barTimer); bar?.remove(); bar = null;
  if (!m) return;
  const el = document.createElement('div');
  el.className = `czt ${m.ok ? 'is-ok' : 'is-bad'}`; el.setAttribute('role', m.ok ? 'status' : 'alert');
  const p = document.createElement('p'); p.textContent = m.text;
  const x = document.createElement('button'); x.type = 'button'; x.setAttribute('aria-label', 'Close message'); x.textContent = '\u00d7';
  const close = () => { clearTimeout(barTimer); el.classList.add('is-out'); window.setTimeout(() => el.remove(), 220); if (bar === el) bar = null; };
  x.onclick = close;
  el.append(p, x); document.body.append(el); bar = el;
  barTimer = window.setTimeout(close, Math.max(m.ok ? 4500 : 7000, m.text.length * 75));
}

/** Asks before something is removed, in the site's own window (not the browser's box). Esc, Cancel or a click outside means no. */
export function ask(title: string, text: string, yes: string): Promise<boolean> {
  return new Promise((resolve) => {
    const d = document.createElement('dialog');
    d.className = 'czq'; d.setAttribute('aria-labelledby', 'czq-t'); d.setAttribute('aria-describedby', 'czq-p');
    const h = document.createElement('h2'); h.id = 'czq-t'; h.textContent = title;
    const p = document.createElement('p'); p.id = 'czq-p'; p.textContent = text;
    const row = document.createElement('div');
    const no = document.createElement('button'); no.type = 'button'; no.textContent = 'Cancel';
    const ok = document.createElement('button'); ok.type = 'button'; ok.textContent = yes; ok.className = 'is-yes';
    let answer = false;
    no.onclick = () => d.close();
    ok.onclick = () => { answer = true; d.close(); };
    d.onclick = (e) => { if (e.target === d) d.close(); };
    d.onclose = () => { d.remove(); resolve(answer); };
    const inner = document.createElement('div'); inner.className = 'czq-in';
    row.append(no, ok); inner.append(h, p, row); d.append(inner); document.body.append(d);
    d.showModal(); no.focus();
  });
}

/* ---- Names: always in capitals, whatever is typed ---- */
/** The typed name in capitals, with only what a certificate name may hold. Keeps the cursor where it was. */
export function capsName(e: ChangeEvent<HTMLInputElement>): string {
  const el = e.target, at = el.selectionStart ?? el.value.length;
  const fix = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[\u2018\u2019]/g, "'").toUpperCase().replace(/[^A-Z .'-]/g, '').replace(/^[^A-Z]+/, '').replace(/ {2,}/g, ' ');
  const v = fix(el.value), pos = Math.min(v.length, fix(el.value.slice(0, at)).length);
  if (v !== el.value) { el.value = v; el.setSelectionRange(pos, pos); }
  return v;
}

/* ---- The Cosmos ID box: COS27- is already there, so only the last four numbers are typed ---- */
const PREFIX = 'COS27-';
/** Only the numbers after COS27- (the whole ID may also be typed or pasted). */
export const idDigits = (v: string) => v.replace(/^\s*(cos|opt)\s*27[\s-]*/i, '').replace(/\D/g, '').slice(0, 5);
/** `value` and `onChange` carry the whole ID (COS27-4821), or nothing while no number is typed. */
export function CosmosIdField({ value, onChange, className = '', wrap = '', ...rest }: {
  value: string; onChange: (id: string) => void; className?: string; wrap?: string;
} & Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange' | 'type'>) {
  const input = useRef<HTMLInputElement>(null), mark = useRef<HTMLSpanElement>(null);
  // the fixed part takes the look of the box it stands in, and the typed numbers start right after it
  useLayoutEffect(() => {
    const el = input.current, p = mark.current;
    if (!el || !p) return;
    const fit = () => {
      el.style.paddingLeft = '';
      const s = getComputedStyle(el), pad = parseFloat(s.paddingLeft) || 0;
      for (const k of ['fontFamily', 'fontSize', 'fontWeight', 'fontStretch', 'letterSpacing'] as const) p.style[k] = s[k];
      p.style.left = `${pad + (parseFloat(s.borderLeftWidth) || 0)}px`;
      el.style.setProperty('padding-left', `${pad + p.offsetWidth + 1}px`, 'important');   // some forms set theirs with !important
    };
    fit();
    let alive = true, w = el.offsetWidth;
    document.fonts?.ready.then(() => { if (alive) fit(); });
    const ro = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(() => { if (el.offsetWidth !== w) { w = el.offsetWidth; fit(); } });
    ro?.observe(el);
    return () => { alive = false; ro?.disconnect(); };
  }, []);
  return (
    <span className={`cid-box ${wrap}`}>
      <span ref={mark} className="cid-box-p" aria-hidden="true">{PREFIX}</span>
      <input placeholder="0000" aria-label="Last four numbers of the Cosmos ID" autoComplete="off" spellCheck={false} inputMode="numeric" {...rest}
        ref={input} type="text" value={idDigits(value)} className={className}
        onChange={(e) => { const d = idDigits(e.target.value); onChange(d && PREFIX + d); }} />
    </span>
  );
}

/* ---- The college box: type a few letters, pick from the list (names from AICTE's public directory) ----
   Colleges in Tamil Nadu come first and are found by any part of their name. A college in another state is shown only
   once its own name is typed in full ("KPR", not "KP", and not "Institute of Technology"). */
type College = { name: string; place: string; key: string; short: string; own: Set<string> };
// words that say what a college is, or stand before many names: typing them does not name one college
const COMMON = new Set(('INSTITUTE INSTITUTES INSTITUTION INSTITUTIONS INSTT INST COLLEGE COLLEGES ENGINEERING ENGG ENGINEERS TECHNOLOGY TECHNOLOGIES TECHNOLOGICAL TECHNICAL TECH TECHNO '
  + 'POLYTECHNIC POLYTECHNICS POLY UNIVERSITY UNIVERSITIES DEEMED SCHOOL ACADEMY FACULTY DEPARTMENT CENTRE CENTER CAMPUS MAIN OFF GROUP TRUST SOCIETY FOUNDATION EDUCATION EDUCATIONAL '
  + 'MANAGEMENT STUDIES STUDY RESEARCH SCIENCE SCIENCES ARTS ART COMMERCE COMPUTER COMPUTERS COMPUTING APPLICATIONS APPLICATION INFORMATION BUSINESS ADMINISTRATION PHARMACY PHARMACEUTICAL '
  + 'ARCHITECTURE DESIGN PLANNING PROFESSIONAL VOCATIONAL ADVANCED ADVANCE HIGHER INTEGRATED DEGREE PG UG POST GRADUATE FIRST GRADE WOMEN WOMENS GIRLS BOYS MEN COED AUTONOMOUS AFFILIATED '
  + 'GOVERNMENT GOVT GOVTAIDED AIDED STATE NATIONAL INDIAN INDIA INTERNATIONAL GLOBAL MODERN NEW PRIVATE LIMITED '
  + 'SRI SHRI SHREE SHRE SMT DR PROF ST SAINT LATE MAHAVIDYALAYA MAHAVIDYALAY VIDYALAYA VIDYAPEETH MEMORIAL WITH FROM NEAR DIST ALL ITS BE TO AT ON BY').split(' '));
const COMMON_START = /^(INDIAN|NATIONAL) INSTITUTE OF (INFORMATION )?TECHNOLOGY\b/;
const SMALL = new Set(['OF', 'AND', 'THE', 'FOR', 'IN', '&']);
const parse = (txt: string): College[] => txt.split(/\r?\n/).filter(Boolean).map((l) => {
  const [name, place] = l.split('|');
  const words = name.split(/[^A-Z0-9&]+/).filter((w) => w && !SMALL.has(w));
  // "KPR Institute of Engineering and Technology" is also found as KPRIET, "PSG College of Technology" as PSGCT
  const short = words.map((w, i) => (i === 0 && w.length <= 4 ? w : w[0])).join('');
  const known = COMMON_START.exec(name), tech = known ? `${known[1][0]}I${known[2] ? 'I' : ''}T` : '';
  const plain = name.replace(/['’]/g, '').replace(/[^A-Z0-9]+/g, ' ').trim();
  // its own words, with letters that stand apart joined: "B.M.S. College of Engineering" is BMS
  const own = new Set(plain.replace(/\b([A-Z0-9]) (?=[A-Z0-9]\b)/g, '$1').split(' ').filter((w) => w.length > 1 && !SMALL.has(w) && !COMMON.has(w)));
  if (tech) own.add(tech);
  if (short.length >= 4) own.add(short);
  return { name, place, key: ` ${name.replace(/[.']/g, '').replace(/[^A-Z0-9]+/g, ' ')} ${place.toUpperCase()}${tech ? ` ${tech}` : ''}`, short, own };
});
const lists: Record<string, Promise<College[]>> = {};
const load = (f: string) => (lists[f] ??= fetch(`${import.meta.env.BASE_URL}data/${f}`).then((r) => { if (!r.ok) throw new Error(f); return r.text(); }).then(parse).catch((e) => { delete lists[f]; throw e; }));

const STEP = 60;
export function collegeError(v: string): string {
  const t = v.trim();
  if (!t) return 'Please choose your college.';
  if (!/^[A-Za-z0-9 .,'’&()/-]+$/.test(t)) return 'Use the college’s name only, without symbols like @.';
  if (t.replace(/[^A-Za-z]/g, '').length < 4) return 'Please write the college’s full name.';
  if (t.length > 120) return 'That name is too long (120 letters at most).';
  return '';
}

export function CollegeField({ id, value, onChange, className, error }: {
  id: string; value: string; onChange: (v: string) => void; className: string; error?: string;
}) {
  const [open, setOpen] = useState(false);
  const [at, setAt] = useState(-1);
  const [near, setNear] = useState<College[]>([]);
  const [rest, setRest] = useState<College[]>([]);
  const wrap = useRef<HTMLDivElement>(null), list = useRef<HTMLUListElement>(null);
  const uid = useId();
  const alive = useRef(true);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  const [count, setCount] = useState(STEP);   // how many are drawn; more follow as the list is scrolled
  const wake = () => {
    if (!near.length) load('colleges-tn.txt').then((l) => { if (alive.current) setNear(l); }, () => {});
    if (!rest.length) load('colleges-in.txt').then((l) => { if (alive.current) setRest(l); }, () => {});
  };
  const q = value.toUpperCase().replace(/[.']/g, '').replace(/[^A-Z0-9]+/g, ' ').trim();
  const found = useMemo(() => {
    if (!open || !near.length) return [];
    // nothing typed yet: Tamil Nadu only, Coimbatore first
    if (!q) return [...near.filter((c) => c.place === 'Coimbatore'), ...near.filter((c) => c.place !== 'Coimbatore')];
    const words = q.split(' '), joined = q.replace(/ /g, '');
    const best: College[] = [], good: College[] = [];
    for (const c of near) {
      if (joined.length > 1 && c.short.startsWith(joined)) best.push(c);
      else if (words.every((w) => c.key.includes(` ${w}`))) (c.key.startsWith(` ${q}`) ? best : good).push(c);
    }
    // other states, after them: one of the typed words must be a whole word of the college's own name
    const typed = [...new Set([...words, q.replace(/\b([A-Z0-9]) (?=[A-Z0-9]\b)/g, '$1').split(' ')[0]])].filter((w) => w.length > 1);
    const first: College[] = [], other: College[] = [];
    for (const c of rest) {
      const mine = typed.filter((w) => c.own.has(w));
      if (!mine.length) continue;
      if (c.own.has(joined)) (c.short === joined || c.key.replace(/ /g, '').startsWith(joined) ? first : other).push(c);
      else if (words.every((w) => c.key.includes(` ${w}`))) (c.key.startsWith(` ${q}`) ? first : other).push(c);
    }
    return [...best, ...good, ...first, ...other];
  }, [open, q, near, rest]);
  const drawn = found.slice(0, count);
  useEffect(() => { setAt(-1); setCount(STEP); if (list.current) list.current.scrollTop = 0; }, [q]);
  useEffect(() => { list.current?.querySelector('.is-at')?.scrollIntoView({ block: 'nearest' }); }, [at]);
  // phones: the box moves up under the header, so its list has room above the keyboard and the bottom bar
  const toTop = () => {
    if (!window.matchMedia('(max-width: 820px)').matches) return;
    window.setTimeout(() => wrap.current?.scrollIntoView({ block: 'start', behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }), 250);
  };
  const pick = (c: College) => { onChange(c.name); setOpen(false); };
  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (!open) { setOpen(true); return; }
      if (drawn.length) setAt((a) => (e.key === 'ArrowDown' ? (a + 1) % drawn.length : (a <= 0 ? drawn.length : a) - 1));
    } else if (e.key === 'Enter' && open && at >= 0 && found[at]) { e.preventDefault(); pick(found[at]); }
    else if (e.key === 'Escape' && open) { e.stopPropagation(); setOpen(false); }
  };
  const exact = found.length === 1 && found[0].name === value;
  return (
    <div ref={wrap} className="clg" onBlur={(e) => { if (!wrap.current?.contains(e.relatedTarget as Node)) setOpen(false); }}>
      <input id={id} type="text" role="combobox" autoComplete="off" spellCheck={false} placeholder="Your college" value={value} maxLength={120}
        aria-expanded={open} aria-controls={`${uid}l`} aria-autocomplete="list" aria-activedescendant={open && at >= 0 ? `${uid}${at}` : undefined}
        aria-invalid={!!error} aria-describedby={error ? `${id}-err` : undefined}
        onFocus={() => { wake(); setOpen(true); toTop(); }} onClick={() => setOpen(true)} onKeyDown={onKey}
        onChange={(e) => { onChange(e.target.value); setOpen(true); }} className={`${className} clg-in`} />
      <i className="clg-arrow" aria-hidden="true" />
      {open && !exact && (near.length > 0) && (
        <div className="clg-pop">
          {!q && <p className="clg-hint">Just type your college name.</p>}
          <ul ref={list} id={`${uid}l`} role="listbox" aria-label="Colleges" data-lenis-prevent
            onScroll={(e) => { const l = e.currentTarget; if (count < found.length && l.scrollTop + l.clientHeight > l.scrollHeight - 400) setCount((n) => n + STEP); }}>
            {drawn.map((c, i) => (
              <li key={`${c.name}|${c.place}|${i}`} id={`${uid}${i}`} role="option" aria-selected={i === at} className={i === at ? 'is-at' : ''}
                onPointerDown={(e) => { if (e.pointerType === 'mouse') e.preventDefault(); }} onClick={() => pick(c)} tabIndex={-1}>
                {c.name}<small>{c.place}</small>
              </li>
            ))}
          </ul>
          {q && !found.length && <p className="clg-hint">Write your college’s full name.</p>}
        </div>
      )}
    </div>
  );
}
