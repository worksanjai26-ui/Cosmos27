import React from 'react';
import { CircleCheck, CircleX, Info, TriangleAlert } from 'lucide-react';

// Every message box on the site and in the staff pages: a printed card with a solid colour block and its icon.
const ICON = { bad: CircleX, warn: TriangleAlert, ok: CircleCheck, info: Info };
export function Note({ tone = 'bad', title, className = '', children }: { tone?: keyof typeof ICON; title?: string; className?: string; children: React.ReactNode }) {
  const Icon = ICON[tone];
  return (
    <div role={tone === 'bad' ? 'alert' : 'status'} className={`note note-${tone} ${className}`}>
      <span className="note-i" aria-hidden="true"><Icon /></span>
      <div className="note-t">{title && <b>{title}</b>}{children}</div>
    </div>
  );
}
