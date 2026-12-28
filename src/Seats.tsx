/* "Registrations closed", shown wherever a pass can be booked while an admin has registrations switched off.
   While they are open it shows nothing. */
import { Lock } from 'lucide-react';
import { siteStatus } from './siteSwitch';

/** Closed from the admin panel's switch. An admin in this tab still sees the open site. */
export const registrationsClosed = () => !siteStatus.registrationsOpen && !siteStatus.staff;

export function SeatsBadge({ className = '' }: { className?: string }) {
  if (!registrationsClosed()) return null;
  return (
    <span className={`seats is-closed ${className}`}>
      <Lock aria-hidden="true" />
      Registrations closed
    </span>
  );
}
