import { useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode, type RefObject } from 'react';
import { createPortal } from 'react-dom';

/* The site's own choice lists, in place of the browser's: `Choose` picks one of a fixed set (like <select>), `Suggest`
   is a text box with ready answers below it (like <datalist>). The list is drawn over the page, so no card cuts it off. */

type Option<T extends string | number> = { value: T; label: string };

function Pop({ anchor, open, id, label, children }: { anchor: RefObject<HTMLElement>; open: boolean; id: string; label: string; children: ReactNode }) {
  const [at, setAt] = useState<CSSProperties | null>(null);
  useLayoutEffect(() => {
    if (!open) { setAt(null); return; }
    const place = () => {
      const r = anchor.current?.getBoundingClientRect();
      if (!r) return;
      const below = window.innerHeight - r.bottom - 14, above = r.top - 14, up = below < 220 && above > below;
      const width = Math.min(Math.max(r.width, 176), window.innerWidth - 16);
      setAt({ left: Math.max(8, Math.min(r.left, window.innerWidth - width - 8)), width, maxHeight: Math.min(320, up ? above : below), ...(up ? { bottom: window.innerHeight - r.top + 6 } : { top: r.bottom + 6 }) });
    };
    place();
    window.addEventListener('scroll', place, true);
    window.addEventListener('resize', place);
    return () => { window.removeEventListener('scroll', place, true); window.removeEventListener('resize', place); };
  }, [open, anchor]);
  if (!open || !at) return null;
  return createPortal(<ul id={id} role="listbox" aria-label={label} className="chs-pop" style={at} data-lenis-prevent>{children}</ul>, document.body);
}

// a press on the list must not take the focus (and close it) before the click lands
const hold = (e: { preventDefault: () => void }) => e.preventDefault();
const show = (uid: string, i: number) => document.getElementById(`${uid}-${i}`)?.scrollIntoView({ block: 'nearest' });

export function Choose<T extends string | number>({ id, value, options, onChange, label, placeholder = 'Choose', className = '' }: {
  id?: string; value: T; options: Option<T>[]; onChange: (v: T) => void; label: string; placeholder?: string; className?: string;
}) {
  const btn = useRef<HTMLButtonElement>(null), uid = useId(), typed = useRef({ text: '', at: 0 });
  const [open, setOpen] = useState(false);
  const picked = options.findIndex((o) => o.value === value);
  const [at, setAt] = useState(0);
  useEffect(() => { if (open) show(uid, at); }, [open, at, uid]);
  const start = () => { btn.current?.focus(); setAt(Math.max(0, picked)); setOpen(true); };   // (Safari does not focus a clicked button)
  const pick = (i: number) => { setOpen(false); if (options[i] && i !== picked) onChange(options[i].value); };
  const onKey = (e: KeyboardEvent) => {
    const last = options.length - 1;
    if (e.key === 'Tab') { setOpen(false); return; }
    if (e.key === 'Escape') { if (open) { e.preventDefault(); e.stopPropagation(); setOpen(false); } return; }
    if (e.key === 'Enter' || (e.key === ' ' && Date.now() - typed.current.at > 700)) { e.preventDefault(); if (open) pick(at); else start(); return; }
    const to = { ArrowDown: Math.min(last, at + 1), ArrowUp: Math.max(0, at - 1), Home: 0, End: last }[e.key];
    if (to !== undefined) { e.preventDefault(); if (open) setAt(to); else start(); return; }
    if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {   // typing jumps to the answer that starts so
      e.preventDefault();
      const now = Date.now();
      typed.current = { text: (now - typed.current.at > 700 ? '' : typed.current.text) + e.key.toLowerCase(), at: now };
      const i = options.findIndex((o) => o.label.toLowerCase().startsWith(typed.current.text));
      if (!open) start();
      if (i >= 0) setAt(i);
    }
  };
  return (
    <>
      <button ref={btn} id={id} type="button" role="combobox" aria-haspopup="listbox" aria-expanded={open} aria-controls={`${uid}l`} aria-activedescendant={open ? `${uid}-${at}` : undefined}
        aria-label={`${label}: ${picked >= 0 ? options[picked].label : placeholder}`} onClick={() => (open ? setOpen(false) : start())} onKeyDown={onKey} onBlur={() => setOpen(false)}
        className={`chs ${picked < 0 ? 'is-empty' : ''} ${className}`}>
        <span>{picked >= 0 ? options[picked].label : placeholder}</span><i aria-hidden="true" />
      </button>
      <Pop anchor={btn} open={open} id={`${uid}l`} label={label}>
        {options.map((o, i) => (
          <li key={o.value} id={`${uid}-${i}`} role="option" aria-selected={i === picked} className={i === at ? 'is-at' : ''}
            onPointerDown={hold} onMouseDown={hold} onPointerMove={() => i !== at && setAt(i)} onClick={() => pick(i)}>{o.label}</li>
        ))}
      </Pop>
    </>
  );
}

export function Suggest({ value, options, onChange, label, placeholder, className = '' }: {
  value: string; options: string[]; onChange: (v: string) => void; label: string; placeholder?: string; className?: string;
}) {
  const box = useRef<HTMLInputElement>(null), uid = useId();
  const [open, setOpen] = useState(false);
  const [at, setAt] = useState(-1);
  // a finished answer shows every choice again, so it can be swapped for another
  const q = value.trim().toLowerCase(), done = options.some((o) => o.toLowerCase() === q);
  const found = done ? options : options.filter((o) => o.toLowerCase().includes(q));
  const pick = (o: string) => { onChange(o); setOpen(false); setAt(-1); };
  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (!open) { setOpen(true); return; }
      if (found.length) setAt((a) => (e.key === 'ArrowDown' ? (a + 1) % found.length : (a <= 0 ? found.length : a) - 1));
    } else if (e.key === 'Enter' && open && found[at]) { e.preventDefault(); pick(found[at]); }
    else if (e.key === 'Escape' && open) { e.stopPropagation(); setOpen(false); }
  };
  return (
    <span className="chs-wrap">
      <input ref={box} type="text" role="combobox" autoComplete="off" value={value} placeholder={placeholder} aria-label={label} aria-expanded={open && found.length > 0} aria-controls={`${uid}l`} aria-autocomplete="list"
        aria-activedescendant={open && found[at] ? `${uid}-${at}` : undefined} className={`${className} chs-in`} onFocus={() => setOpen(true)} onClick={() => setOpen(true)} onBlur={() => { setOpen(false); setAt(-1); }}
        onKeyDown={onKey} onChange={(e) => { onChange(e.target.value); setOpen(true); setAt(-1); }} />
      <i aria-hidden="true" />
      <Pop anchor={box} open={open && found.length > 0} id={`${uid}l`} label={label}>
        {found.map((o, i) => (
          <li key={o} id={`${uid}-${i}`} role="option" aria-selected={o === value} className={i === at ? 'is-at' : ''} onPointerDown={hold} onMouseDown={hold} onPointerMove={() => i !== at && setAt(i)} onClick={() => pick(o)}>{o}</li>
        ))}
      </Pop>
    </span>
  );
}
