import { useEffect, useId, useMemo, useRef, useState, type ChangeEvent, type KeyboardEvent } from 'react';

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

/* ---- The college box: type a few letters, pick from the list (names from AICTE's public directory) ---- */
type College = { name: string; place: string; key: string; short: string };
const SMALL = new Set(['OF', 'AND', 'THE', 'FOR', 'IN', '&']);
const parse = (txt: string): College[] => txt.split('\n').filter(Boolean).map((l) => {
  const [name, place] = l.split('|');
  const words = name.split(/[^A-Z0-9&]+/).filter((w) => w && !SMALL.has(w));
  // "KPR Institute of Engineering and Technology" is also found as KPRIET, "PSG College of Technology" as PSGCT
  const short = words.map((w, i) => (i === 0 && w.length <= 4 ? w : w[0])).join('');
  const tech = /^(INDIAN|NATIONAL) INSTITUTE OF TECHNOLOGY\b/.exec(name);
  return { name, place, key: ` ${name.replace(/[.']/g, '').replace(/[^A-Z0-9]+/g, ' ')} ${place.toUpperCase()}${tech ? (tech[1] === 'INDIAN' ? ' IIT' : ' NIT') : ''}`, short };
});
const lists: Record<string, Promise<College[]>> = {};
const load = (f: string) => (lists[f] ??= fetch(`${import.meta.env.BASE_URL}data/${f}`).then((r) => { if (!r.ok) throw new Error(f); return r.text(); }).then(parse).catch((e) => { delete lists[f]; throw e; }));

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
  const wake = () => {
    if (!near.length) load('colleges-tn.txt').then((l) => { if (alive.current) setNear(l); }, () => {});
    if (!rest.length) load('colleges-in.txt').then((l) => { if (alive.current) setRest(l); }, () => {});
  };
  const q = value.toUpperCase().replace(/[.']/g, '').replace(/[^A-Z0-9]+/g, ' ').trim();
  const found = useMemo(() => {
    if (!open || !near.length) return [];
    if (!q) return near.filter((c) => c.place === 'Coimbatore').slice(0, 40);
    const words = q.split(' '), joined = q.replace(/ /g, '');
    const best: College[] = [], good: College[] = [];
    for (const l of [near, rest]) for (const c of l) {
      if (joined.length > 1 && c.short.startsWith(joined)) best.push(c);
      else if (words.every((w) => c.key.includes(` ${w}`))) (c.key.startsWith(` ${q}`) ? best : good).push(c);
      if (best.length > 60) break;
    }
    return [...best, ...good].slice(0, 60);
  }, [open, q, near, rest]);
  useEffect(() => { setAt(-1); if (list.current) list.current.scrollTop = 0; }, [q]);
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
      if (found.length) setAt((a) => (e.key === 'ArrowDown' ? (a + 1) % found.length : (a <= 0 ? found.length : a) - 1));
    } else if (e.key === 'Enter' && open && at >= 0 && found[at]) { e.preventDefault(); pick(found[at]); }
    else if (e.key === 'Escape' && open) { e.stopPropagation(); setOpen(false); }
  };
  const exact = found.length === 1 && found[0].name === value;
  return (
    <div ref={wrap} className="clg" onBlur={(e) => { if (!wrap.current?.contains(e.relatedTarget as Node)) setOpen(false); }}>
      <input id={id} type="text" role="combobox" autoComplete="off" spellCheck={false} placeholder="Type to find your college" value={value} maxLength={120}
        aria-expanded={open} aria-controls={`${uid}l`} aria-autocomplete="list" aria-activedescendant={open && at >= 0 ? `${uid}${at}` : undefined}
        aria-invalid={!!error} aria-describedby={error ? `${id}-err` : undefined}
        onFocus={() => { wake(); setOpen(true); toTop(); }} onClick={() => setOpen(true)} onKeyDown={onKey}
        onChange={(e) => { onChange(e.target.value); setOpen(true); }} className={`${className} clg-in`} />
      <i className="clg-arrow" aria-hidden="true" />
      {open && !exact && (near.length > 0) && (
        <div className="clg-pop">
          {!q && <p className="clg-hint">Colleges near Coimbatore. Type to search all of India.</p>}
          <ul ref={list} id={`${uid}l`} role="listbox" aria-label="Colleges" data-lenis-prevent>
            {found.map((c, i) => (
              <li key={`${c.name}|${c.place}|${i}`} id={`${uid}${i}`} role="option" aria-selected={i === at} className={i === at ? 'is-at' : ''}
                onPointerDown={(e) => { if (e.pointerType === 'mouse') e.preventDefault(); }} onClick={() => pick(c)} tabIndex={-1}>
                {c.name}<small>{c.place}</small>
              </li>
            ))}
          </ul>
          {q && !found.length && <p className="clg-hint">{rest.length ? 'Not in the list. Write your college’s full name and carry on.' : 'Searching…'}</p>}
        </div>
      )}
    </div>
  );
}
