/* The home page's four worlds in a thread of their own (WorldStage.tsx starts it). First message: the canvas and its setup. */
import { createWorlds, type WorldsCore, type WorldSetup, type WorldWord } from './worldsArt';

const port = self as unknown as { postMessage: (m: 'shown' | 'none') => void; onmessage: ((e: MessageEvent) => void) | null };
let core: WorldsCore | null = null;
port.onmessage = (e: MessageEvent<WorldWord | { canvas: OffscreenCanvas; setup: WorldSetup }>) => {
  if ('canvas' in e.data) {
    core = createWorlds(e.data.canvas, e.data.setup, () => port.postMessage('shown'));
    if (!core) port.postMessage('none');
  } else core?.hear(e.data);
};
