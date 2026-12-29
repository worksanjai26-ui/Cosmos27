/* Keeps an open page in step with the admin panel's registration switches: it asks the server every 15 seconds or so (and
   at once when the visitor comes back to the tab), and redraws only what changed. The page is not reloaded, so nobody
   loses a form, least of all someone who has just paid. Someone filling in a booking keeps it (App.tsx, startedKinds). */
import { fetchSiteStatus, type SiteStatus } from './backend';
import { siteStatus, statusChanged } from './siteSwitch';
import { registrationsClosed } from './Seats';
import { tell } from './formKit';

/** Copies the server's answer. A database without the two switches yet has one for both. */
export const readRegistrations = (s: SiteStatus) => {
  siteStatus.hackathonOpen = (s.hackathon_open ?? s.registrations_open) !== false;
  siteStatus.eventsOpen = (s.events_open ?? s.registrations_open) !== false;
};

export function startLiveStatus(onSite: () => boolean) {
  let timer = 0, asking = false;
  const check = async () => {
    clearTimeout(timer);
    if (asking) return;
    if (!document.hidden && onSite()) {
      asking = true;
      try {
        const s = await fetchSiteStatus();
        const was = [registrationsClosed('hackathon'), registrationsClosed('events')];
        readRegistrations(s);
        const now = [registrationsClosed('hackathon'), registrationsClosed('events')];
        const changed = [0, 1].filter((i) => was[i] !== now[i]);
        if (changed.length) {
          statusChanged();
          const say = (closed: boolean) => {
            const which = changed.filter((i) => now[i] === closed);
            if (!which.length) return '';
            const name = which.length === 2 ? 'Registrations' : which[0] === 0 ? 'Hackathon registrations' : 'Event registrations';
            return `${name} are ${closed ? 'now closed' : 'open again'}.`;
          };
          if (!siteStatus.registering) tell({ ok: !changed.some((i) => now[i]), text: [say(true), say(false)].filter(Boolean).join(' ') });
        }
      } catch { /* no connection: asked again next time */ }
      asking = false;
    }
    timer = window.setTimeout(check, 12000 + Math.random() * 6000);   // spread out, so everyone does not ask together
  };
  timer = window.setTimeout(check, 12000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) check(); });
}
