import React, { Suspense, lazy } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import App from './App';
import Maintenance from './Maintenance';
import LaptopOnly from './LaptopOnly';
import { LAPTOP } from './phone';
import { SKY_STILL } from './Space';
import { BACKEND_ENABLED, adminSignedIn, fetchSiteStatus } from './backend';
import { restoreReturnHash } from './supabase';
import { SITE_EVENT, PAGE_EVENT, SKIP_GATE_KEY, siteStatus, STAFF_VIEW_KEY } from './siteSwitch';
import './index.css';
import './premium.css';
import { cosmosCursorCss } from './cosmos';
import { startOffscreenPause } from './offscreenPause';
import { startLive } from './live';
import { readRegistrations, startLiveStatus } from './liveStatus';
import { startViewTime } from './viewTime';

startOffscreenPause();
startLive();

// The app loaded, so the start page's one-time self-heal reload (index.html) can be used again next time.
try { sessionStorage.removeItem('optimus27.healed'); } catch { /* storage blocked */ }

// Google sends people back to the site root; put the page they signed in from (#mypass, #admin, #scan) back.
restoreReturnHash();

// The admin panel and the scanner are not linked from the site; open /admin or /scan (or /#admin and /#scan on
// hosts without SPA rewrites, which is the reliable URL on GitHub Pages, served under a sub-path). Laptops only.
// The admin address opens the site unless an admin is already signed in (mayOpenAdmin): they sign in on My Pass, or on
// the scanner page while maintenance mode hides My Pass.
const AdminPage = lazy(() => import('./AdminPage'));
const ScanPage = lazy(() => import('./ScanPage'));
// On this computer only (never in the published site): one-click practice sign-ins for the admin panel and the scanner.
const TestBar = import.meta.env.DEV ? lazy(() => import('./TestBar')) : null;
const base = import.meta.env.BASE_URL.replace(/\/+$/, '');
type Page = 'admin' | 'scan' | 'site';
const pageOf = (): Page => {
  const path = window.location.pathname.replace(/\/+$/, '');
  if (path === base + '/admin' || window.location.hash === '#admin') return 'admin';
  if (path === base + '/scan' || window.location.hash === '#scan') return 'scan';
  return 'site';
};

// One React root for the page. On the dev server a code change can run this file again; reusing the root
// re-renders in place instead of starting a second copy of the site below the first.
const w = window as typeof window & { __optimusRoot?: Root };
const root = (w.__optimusRoot ??= createRoot(document.getElementById('root')!));
// The admin panel's switches (maintenance, registrations). Read before the site shows (the loading screen covers the
// wait, at most 3 s); if the server cannot be reached the site simply opens.
const refreshStatus = async () => {
  try { siteStatus.staff = sessionStorage.getItem(STAFF_VIEW_KEY) === '1'; } catch { /* storage blocked */ }
  if (!BACKEND_ENABLED) return;
  try {
    const s = await Promise.race([fetchSiteStatus(), new Promise<null>((r) => setTimeout(() => r(null), 3000))]);
    if (s) { siteStatus.maintenance = !!s.maintenance; readRegistrations(s); siteStatus.payments = !!s.payments; }
  } catch { /* the switches stay as they were */ }
};
// Staff reminder while maintenance is on: they see the real site, visitors do not.
const MaintenanceNote = () => (
  <div role="status" style={{ position: 'fixed', left: 12, bottom: 12, zIndex: 9000, padding: '8px 12px', font: "700 11px/1.3 'Bai Jamjuree', sans-serif",
    letterSpacing: '.18em', textTransform: 'uppercase', color: '#04050b', background: 'linear-gradient(180deg, #eef2fa, #a6b2cf)',
    borderRadius: 15 }}>
    Maintenance mode is on · visitors see the maintenance page
  </div>
);

// The site's own short loading cover (App.tsx draws the same one), shown the moment "← SITE" is pressed.
const Cover = () => (
  <div className="site-cover" role="status" aria-label="Loading COSMOS'27">
    <img src={base + '/assets/cosmos-mark.webp'} alt="" className="w-16 h-16 object-contain opacity-90" />
    <span className="site-cover-bar"><i /></span>
  </div>
);

// With no answer from the server, only a tab where an admin was already in goes on (the panel then says what is wrong).
const mayOpenAdmin = async () => {
  if (!LAPTOP || !BACKEND_ENABLED) return false;
  try { return await Promise.race([adminSignedIn(), new Promise<never>((_, no) => setTimeout(no, 8000))]); }
  catch { try { return sessionStorage.getItem(STAFF_VIEW_KEY) === '1'; } catch { return false; } }
};

let shown: Page | null = null;
let showSeq = 0;
const show = async (page: Page) => {
  if (page === shown) return;
  const seq = ++showSeq;
  if (page === 'admin') {
    const allowed = await mayOpenAdmin();
    if (seq !== showSeq || pageOf() !== 'admin') return;   // left again meanwhile
    if (!allowed) {
      history.replaceState(null, '', base + '/' + window.location.search);
      page = 'site';
      if (shown === 'site') return;
    }
  }
  // coming back to the site from the scanner or the admin panel: straight in, no loading or ENTER screen
  if (shown && page === 'site') {
    try { sessionStorage.setItem(SKIP_GATE_KEY, '1'); } catch { /* storage blocked */ }
    document.title = "COSMOS'27 · KPR Institute of Engineering and Technology";
    root.render(<React.StrictMode><Cover /></React.StrictMode>);
  }
  shown = page;
  if (page !== 'site') new Image().src = SKY_STILL;   // the site's background, ready for the way back
  if (page === 'site') {
    await refreshStatus();
    if (seq !== showSeq) return;   // another page was asked for meanwhile
  }
  // the loading screen first: once the browser has shown it, it runs by itself, whatever the page is busy with
  if (document.getElementById('splash')) await (window as Window & { __introMoving?: Promise<void> }).__introMoving;
  if (seq !== showSeq) return;
  const maintenanceForVisitor = page === 'site' && siteStatus.maintenance && !siteStatus.staff;
  root.render(
    <React.StrictMode>
      {/* the pointer on every page (the site's own pages tint it to the arena) */}
      <style dangerouslySetInnerHTML={{ __html: cosmosCursorCss('#cfe0ff') }} />
      {page !== 'site' && !LAPTOP ? <LaptopOnly page={page} />
        : page === 'admin' ? <Suspense fallback={null}><AdminPage /></Suspense>
        : page === 'scan' ? <Suspense fallback={null}><ScanPage /></Suspense>
        : maintenanceForVisitor ? <Maintenance />
        : <>{siteStatus.maintenance && <MaintenanceNote />}<App /></>}
      {TestBar && <Suspense fallback={null}><TestBar page={page} /></Suspense>}
    </React.StrictMode>
  );
};
// "← SITE" in the admin panel or the scanner: show the site in this same page (no reload, no intro screens).
window.addEventListener(SITE_EVENT, () => show('site'));
// My Pass's OPEN SCANNER / OPEN ADMIN PANEL, and the browser's Back / Forward between them and the site.
window.addEventListener(PAGE_EVENT, () => show(pageOf()));
window.addEventListener('popstate', () => show(pageOf()));
show(pageOf());
if (BACKEND_ENABLED) startViewTime(() => shown === 'site');
if (BACKEND_ENABLED) startLiveStatus(() => shown === 'site', () => { shown = null; void show('site'); });
