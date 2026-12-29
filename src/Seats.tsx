/* "Registrations closed", shown wherever a pass can be booked while an admin has them switched off. The hackathon and the
   other events are closed separately. While they are open it shows nothing. */
import { useSyncExternalStore } from 'react';
import { Lock } from 'lucide-react';
import { siteStatus, onStatus, statusVersion } from './siteSwitch';

export type RegKind = 'hackathon' | 'events';
export const regKind = (id: string): RegKind => (id === 'hackathon' ? 'hackathon' : 'events');   // a pass or an event

/** Closed from the admin panel's switches; without a kind: both are. An admin in this tab still sees the open site. */
export const registrationsClosed = (kind?: RegKind): boolean => {
  if (siteStatus.staff) return false;
  if (!kind) return registrationsClosed('hackathon') && registrationsClosed('events');
  return kind === 'hackathon' ? !siteStatus.hackathonOpen : !siteStatus.eventsOpen;
};
/** Redraws the component when an admin closes or reopens registrations while the page is open (liveStatus.ts). */
export const useSiteStatus = () => useSyncExternalStore(onStatus, statusVersion);

export function SeatsBadge({ kind, className = '' }: { kind?: RegKind; className?: string }) {
  useSiteStatus();
  const h = registrationsClosed('hackathon'), e = registrationsClosed('events');
  const text = kind ? (registrationsClosed(kind) ? 'Registrations closed' : '')
    : h && e ? 'Registrations closed' : h ? 'Hackathon registrations closed' : e ? 'Event registrations closed' : '';
  if (!text) return null;
  return (
    <span className={`seats is-closed ${className}`}>
      <Lock aria-hidden="true" />
      {text}
    </span>
  );
}
