import { useEffect } from 'react';
import { Note } from './Note';
import { markEntered, openSite } from './siteSwitch';

/** Shown on phones and tablets in place of the admin panel and the attendance portal, which open on a laptop only. */
export default function LaptopOnly({ page }: { page: 'admin' | 'scan' }) {
  const name = page === 'admin' ? 'admin panel' : 'attendance portal';
  useEffect(() => {
    document.title = "Open on a laptop · COSMOS'27";
    document.getElementById('splash')?.remove();
    markEntered();   // later loads in this tab show the short loading cover
  }, []);
  return (
    <main className="min-h-screen bg-slate-950 text-slate-100 font-sans flex flex-col items-center justify-center gap-5 p-5">
      <img src={import.meta.env.BASE_URL + 'assets/cosmos-logo.webp'} alt="COSMOS'27" width={1532} height={527} className="w-56 h-auto" />
      <Note tone="info" title="Open this on a laptop" className="w-full max-w-md">The {name} does not open on phones or tablets. Use a laptop or a desktop computer.</Note>
      <button type="button" onClick={openSite} className="tfb tfb-gold px-6 py-3 text-sm">Go to the site</button>
    </main>
  );
}
