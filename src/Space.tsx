/* The sky behind every page: live 3D space (src/three/space.ts, spaceHost.ts) with a meteor now and then. Where WebGL is missing it
   is a painted star sky instead. `scene`: still behind the logo, the galaxy after it, or the page's own place. */
import { useEffect, useRef, useState } from 'react';
import { DeepSky, SkyMeteors } from './sky';
import { mountSpace, type SpaceHandle } from './three/spaceHost';
import type { SpaceScene } from './three/space';
import { spaceMade, whenStill } from './pageSwitch';
import { FEEBLE, PHONE, SAVING } from './phone';

/** A finished picture of this sky. It is there from the first moment, and the live sky fades in over it. */
export const SKY_STILL = `${import.meta.env.BASE_URL}worlds/sky-still.webp`;

export default function Space({ scene }: { scene: SpaceScene }) {
  const host = useRef<HTMLDivElement>(null);
  const handle = useRef<SpaceHandle | null>(null);
  const now = useRef(scene);
  now.current = scene;
  const [state, setState] = useState<'waiting' | 'ready' | 'off' | 'picture'>(FEEBLE ? 'picture' : 'waiting');

  useEffect(() => {
    const root = document.documentElement;
    if (FEEBLE) {
      // the page comes first: the picture stays until the visitor is in and has been still for a moment, and comes back if
      // the device cannot keep up
      root.classList.add('space-off'); spaceMade();
      if (SAVING || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      let cancel = () => {}, timer = 0;
      const back = () => { root.classList.add('space-off'); setState('picture'); handle.current?.dispose(); handle.current = null; };
      const wait = () => {
        if (document.getElementById('splash') || now.current === 'logo') { timer = window.setTimeout(wait, 400); return; }
        cancel = whenStill(() => {
          handle.current = mountSpace(host.current!, import.meta.env.BASE_URL, now.current, (a) => { if (a === 'shown') { root.classList.remove('space-off'); setState('ready'); } else if (a === 'lost') back(); });
        }, 15000);
      };
      timer = window.setTimeout(wait, 2500);
      return () => { clearTimeout(timer); cancel(); handle.current?.dispose(); handle.current = null; };
    }
    const off = () => { root.classList.add('space-off'); setState('off'); spaceMade(); };
    const h = mountSpace(host.current!, import.meta.env.BASE_URL, now.current, (a) => { if (a === 'shown') setState('ready'); else if (a === 'ready') spaceMade(); else off(); });
    handle.current = h;
    return () => { h.dispose(); handle.current = null; };
  }, []);
  useEffect(() => handle.current?.setScene(scene), [scene, state]);

  return (
    <div className="cz-sky fixed inset-0 z-0 pointer-events-none overflow-hidden" aria-hidden="true">
      {state === 'off' && <><div className="cz-nebula absolute inset-0" /><div className="cz-milkyway" /><DeepSky /></>}
      {state !== 'off' && <img src={SKY_STILL} alt="" draggable={false} className="cz-sky-still" />}
      <div ref={host} className={`cz-space3d ${state === 'ready' ? 'is-on' : ''}`} />
      {scene !== 'logo' && !PHONE && !FEEBLE && <SkyMeteors />}
    </div>
  );
}
