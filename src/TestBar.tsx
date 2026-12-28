/* Only on the dev server (main.tsx): opens the admin panel, the scanner and My Pass with a practice account, so they can
   be tried without Google or the real database. Everything it does stays in this browser. */
import { useState } from 'react';
import { practiceAs } from './mockSupabase';
import { SKIP_GATE_KEY } from './siteSwitch';

type Who = Parameters<typeof practiceAs>[0];
const go = (who: Who, hash: string) => {
  practiceAs(who);
  sessionStorage.setItem(SKIP_GATE_KEY, '1');
  history.replaceState(null, '', `/?mock${hash}`);
  window.location.reload();
};
const LINKS: [name: string, who: Who, hash: string, page: string][] = [
  ['Admin panel', 'admin', '#admin', 'admin'],
  ['Scanner', 'admin', '#scan', 'scan'],
  ['Participant', 'participant', '#mypass', ''],
  ['Signed out', null, '', '']
];

export default function TestBar({ page }: { page: string }) {
  const [open, setOpen] = useState(() => localStorage.getItem('cosmos.testBar') !== '0');
  const flip = () => { localStorage.setItem('cosmos.testBar', open ? '0' : '1'); setOpen(!open); };
  return (
    <nav className="test-bar" aria-label="Test on this computer">
      <button type="button" onClick={flip} aria-expanded={open} className="test-bar-t">Test{open ? ' \u2212' : ' +'}</button>
      {open && LINKS.map(([name, who, hash, p]) => (
        <button key={name} type="button" onClick={() => go(who, hash)} aria-current={p === page ? 'page' : undefined}>{name}</button>
      ))}
      <style>{`
        .test-bar { position: fixed; left: 12px; bottom: 56px; z-index: 9001; display: flex; flex-wrap: wrap; gap: 4px; max-width: calc(100vw - 24px); padding: 4px; border-radius: 14px;
          background: rgba(8,10,24,.94); border: 1px solid rgba(160,180,240,.35); }
        .test-bar button { min-height: 34px; padding: 0 12px; border: 0; border-radius: 10px; background: none; color: #dfe6fb; font: 600 13px/1 Geist, system-ui, sans-serif; cursor: pointer; }
        .test-bar button:hover { background: rgba(160,180,240,.18); }
        .test-bar button[aria-current] { background: #cfe0ff; color: #0a0d1e; }
        .test-bar .test-bar-t { color: #9fb4ea; }
        @media (max-width: 767px) { .test-bar { bottom: 84px; } .test-bar button { padding: 0 9px; font-size: 12px; } }
      `}</style>
    </nav>
  );
}
