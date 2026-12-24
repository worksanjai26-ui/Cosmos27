/* The sky behind every page: live 3D space (src/three/space.ts) with a meteor now and then. Where WebGL is missing it
   is a painted star sky instead. `scene`: still behind the logo, the galaxy after it, or the page's own place. */
import { useEffect, useRef, useState } from 'react';
import { DeepSky, SkyMeteors } from './sky';
import type { SpaceHandle, SpaceScene } from './three/space';

export default function Space({ scene }: { scene: SpaceScene }) {
  const host = useRef<HTMLDivElement>(null);
  const handle = useRef<SpaceHandle | null>(null);
  const now = useRef(scene);
  now.current = scene;
  const [state, setState] = useState<'waiting' | 'ready' | 'off'>('waiting');

  useEffect(() => {
    let stopped = false;
    const off = () => { if (!stopped) { document.documentElement.classList.add('space-off'); setState('off'); } };
    import('./three/space').then((m) => {
      if (stopped || !host.current) return;
      handle.current = m.mountSpace(host.current, import.meta.env.BASE_URL, now.current, () => { if (!stopped) setState('ready'); }, off);
      if (!handle.current) off();
    }, off);
    return () => { stopped = true; handle.current?.dispose(); handle.current = null; };
  }, []);
  useEffect(() => handle.current?.setScene(scene), [scene, state]);

  return (
    <div className="cz-sky fixed inset-0 z-0 pointer-events-none overflow-hidden" aria-hidden="true">
      {state === 'off' && <><div className="cz-nebula absolute inset-0" /><div className="cz-milkyway" /><DeepSky /></>}
      <div ref={host} className={`cz-space3d ${state === 'ready' ? 'is-on' : ''}`} />
      {scene !== 'logo' && <SkyMeteors />}
    </div>
  );
}
