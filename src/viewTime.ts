/* How long visitors look at the site, for the admin panel's Viewing time. Only the time the site is on screen and in use
   counts: not a tab in the background, not one left alone for 5 minutes, not the admin panel, the scanner or the
   maintenance page. Sent once a minute and when the visitor leaves. Staff are left out here and again by the server. */
import { addViewTime } from './backend';
import { siteStatus } from './siteSwitch';

const IDLE_MS = 5 * 60 * 1000, LEFT_KEY = 'cosmos27.viewLeft', ID_KEY = 'cosmos27.viewer', MOST = 600;

export function startViewTime(onSite: () => boolean) {
  let id = '', secs = 0, used = Date.now(), sending = false, off = false, sinceSent = 0;
  try {
    id = localStorage.getItem(ID_KEY) ?? '';
    if (!id) localStorage.setItem(ID_KEY, id = crypto.randomUUID());
    secs = Math.min(MOST, Number(localStorage.getItem(LEFT_KEY)) || 0);   // counted last time, but not sent before the page closed
  } catch { return; }   // storage blocked: this browser cannot be told apart from others
  const keep = () => { try { if (secs) localStorage.setItem(LEFT_KEY, String(secs)); else localStorage.removeItem(LEFT_KEY); } catch { /* storage blocked */ } };
  const send = async () => {
    sinceSent = 0;
    if (sending || off || secs < 5) return;
    sending = true;
    const n = secs;
    keep();
    try { await addViewTime(id, n); secs = Math.max(0, secs - n); keep(); }
    catch (e) { secs = Math.min(MOST, secs); if ((e as { code?: string })?.code === 'PGRST202') off = true; }   // the database is not updated yet
    sending = false;
  };
  const touch = () => { used = Date.now(); };
  for (const ev of ['pointerdown', 'pointermove', 'keydown', 'wheel', 'touchstart', 'scroll']) window.addEventListener(ev, touch, { passive: true, capture: true });
  window.setInterval(() => {
    if (document.hidden || !onSite() || siteStatus.staff || siteStatus.maintenance || Date.now() - used > IDLE_MS) return;
    secs++; sinceSent++;
    if (sinceSent >= 60) void send();
  }, 1000);
  document.addEventListener('visibilitychange', () => { if (document.hidden) void send(); else touch(); });
}
