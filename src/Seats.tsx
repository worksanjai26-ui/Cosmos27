/* The one seats message used wherever a closing date used to matter: "Limited seats available", or
   "Registrations closed" while an admin has them switched off. */
import { Lock, Ticket } from 'lucide-react';
import { siteStatus } from './siteSwitch';

export const SEATS_TEXT = 'Limited seats available';
/** Closed from the admin panel's switch. An admin in this tab still sees the open site. */
export const registrationsClosed = () => !siteStatus.registrationsOpen && !siteStatus.staff;

export function SeatsBadge({ className = '' }: { className?: string }) {
  const closed = registrationsClosed();
  return (
    <span className={`seats ${closed ? 'is-closed' : ''} ${className}`}>
      {closed ? <Lock aria-hidden="true" /> : <Ticket aria-hidden="true" />}
      {closed ? 'Registrations closed' : SEATS_TEXT}
    </span>
  );
}
