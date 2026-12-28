/* A real-time 3D scene in the page: the one at the top of an event's details (EventStage) and the hackathon's meal
   (Stage3D). A finished picture of the scene (public/stages) is there from the first moment; three.js and the scene are
   fetched when it comes near the screen, and the live scene takes the picture's place once it is ready. Devices without
   WebGL keep the picture; `fallback` stands in when even that is missing. */
import { ReactNode, useEffect, useRef, useState } from 'react';
import { Planet, ArenaKey } from './cosmos';
import type { StageHandle } from './three/eventStage';
import { whenStill } from './pageSwitch';
import { PHONE } from './phone';

const ABOUT: Record<string, string> = {
  hackathon: 'A laptop running code beside a development board and a 24-hour countdown',
  paper: 'A research journal turning its pages under a desk lamp while a pen marks the lines that matter',
  project: 'A robot arm moving a part between two pads',
  poster: 'Technical posters on stands, lit by two gallery lamps',
  'presentation-4': 'A pitch stage with a slide deck, rising columns and a microphone',
  'workshop-core': 'A self-driving rover scanning the road and blocking attacks',
  'workshop-track-2': 'A 3D chart re-shaping itself on a glass table',
  gaming: 'A battle royale island with a closing safe zone and a supply drop',
  'quiz-fun': 'An auction gavel, cricket ball, bat and bid paddles',
  photography: 'A camera with its iris opening and closing among printed photos'
};

type StageProps = { scene: string; accent: string; label: string; className?: string; fallback: ReactNode; hint?: boolean };

const still = (scene: string) => `${import.meta.env.BASE_URL}stages/${scene}.webp`;
/** Fetches the pictures of all the scenes ahead of time, so opening an event never waits for one. */
export const fetchStills = () => { for (const id of Object.keys(ABOUT)) { const i = new Image(); i.fetchPriority = 'low'; i.src = still(id); } };

/** Phones show the picture only: drawing the scene live would hold up their scrolling. */
export function Stage3D(props: StageProps) {
  if (!PHONE) return <LiveStage {...props} />;
  return (
    <div className={`ev3d ${props.className ?? ''}`} role="img" aria-label={props.label}>
      <div className="ev3d-host"><img className="ev3d-still" src={still(props.scene)} alt="" decoding="async" loading="lazy" draggable={false} /></div>
    </div>
  );
}

function LiveStage({ scene, accent, label, className = '', fallback, hint = false }: StageProps) {
  const host = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<'waiting' | 'ready' | 'off'>('waiting');
  const [noPicture, setNoPicture] = useState(false);

  useEffect(() => {
    const el = host.current;
    if (!el) return;
    let handle: StageHandle | null = null, stopped = false, loading = false, near = false, seen = false, cancel = () => {};
    // All scenes share one renderer, so a scene shown later takes it from this one: it is built again when this
    // comes back on screen.
    const open = () => {
      if (loading || handle?.alive()) return;
      loading = true;
      import('./three/eventStage').then(
        // never while a page is still moving in or the visitor is busy: building the scene then would hold that up
        (m) => { cancel = whenStill(() => { if (near) m.prepareStudio(); cancel = whenStill(() => {
          loading = false;
          if (stopped || !near) return;
          handle = m.mountEventStage(el, scene, accent, () => { if (!stopped) setState('ready'); });
          handle?.setVisible(seen);
          setState(handle ? 'waiting' : 'off');
        }); }); },
        () => { loading = false; if (!stopped) setState('off'); }
      );
    };
    let watcher: IntersectionObserver | null = null, eye: IntersectionObserver | null = null;
    if (typeof IntersectionObserver === 'undefined') { near = seen = true; open(); }
    else {
      watcher = new IntersectionObserver((entries) => {
        near = entries[entries.length - 1].isIntersecting;
        if (near) open();
      }, { rootMargin: '900px 0px' });
      watcher.observe(el);
      // built ahead of time, but only drawn while it can be seen
      eye = new IntersectionObserver((entries) => {
        seen = entries[entries.length - 1].isIntersecting;
        handle?.setVisible(seen);
      }, { rootMargin: '60px 0px' });
      eye.observe(el);
    }
    return () => {
      stopped = true;
      cancel();
      watcher?.disconnect();
      eye?.disconnect();
      handle?.dispose();
    };
  }, [scene, accent]);

  return (
    <div className={`ev3d ${className}`} role="img" aria-label={label}>
      <div className={`ev3d-host ev3d-first ${state === 'ready' ? 'is-over' : ''}`}><img className="ev3d-still" src={still(scene)} alt="" draggable={false} onError={() => setNoPicture(true)} /></div>
      <div ref={host} className="ev3d-host" />
      {state === 'off' && noPicture && <div className="ev3d-fallback">{fallback}</div>}
      {state === 'ready' && hint && <span className="ev3d-hint" aria-hidden="true">{window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'Tap to play' : 'Drag to turn'}</span>}
    </div>
  );
}

export default function EventStage({ eventId, arena, accent, title }: { eventId: string; arena: ArenaKey; accent: string; title: string }) {
  return <Stage3D scene={eventId} accent={accent} label={`${title}: ${ABOUT[eventId] ?? 'event illustration'}`} hint fallback={<Planet arena={arena} size={84} />} />;
}
