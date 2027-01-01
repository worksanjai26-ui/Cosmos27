/* Maintenance has just been switched on while someone has the site open: they get one minute and a countdown before the
   maintenance page takes over (liveStatus.ts calls this). It sits over everything, popups too, and can be made small so the
   page can still be used. Anyone on the payment step stays until they have sent their details: they may already have paid. */
import { siteStatus } from './siteSwitch';

export const WARN_MS = 60 * 1000;
let card: HTMLElement | null = null, timer = 0;

export const closingSoon = () => !!card;
export const cancelClosing = () => { clearInterval(timer); card?.remove(); card = null; };

export function warnClosing(close: () => void) {
  if (card) return;
  const ends = Date.now() + WARN_MS, el = card = document.createElement('div');
  el.className = 'mnt-soon';
  el.setAttribute('role', 'alert');
  el.innerHTML = '<div><b>The website is going under maintenance</b><p class="mnt-soon-t"></p></div><span class="mnt-soon-n" aria-hidden="true"></span><button type="button">OK</button>';
  const text = el.querySelector('p')!, clock = el.querySelector('span')!, ok = el.querySelector('button')!;
  ok.onclick = () => el.classList.add('is-small');
  let was = '';
  const say = (t: string) => { if (t !== was) { was = t; text.textContent = t; } };   // spoken once, not every second
  const tick = () => {
    const left = Math.max(0, Math.ceil((ends - Date.now()) / 1000));
    clock.textContent = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
    if (siteStatus.paying) {
      if (!left) el.classList.add('is-held');
      say('If you have already paid, stay on this page and send your payment details. It stays open until you finish.');
    } else if (!left) { cancelClosing(); close(); }
    else say('This page closes in 1 minute. If you are booking a pass, please book it tomorrow.');
  };
  tick();
  document.body.append(el);
  timer = window.setInterval(tick, 500);
}
