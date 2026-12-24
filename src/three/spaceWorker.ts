/* Space in a thread of its own (spaceHost.ts starts it). First message: the canvas and its setup; then Words. */
import { createSpace, type Answer, type SpaceCore, type SpaceSetup, type Word } from './space';

const port = self as unknown as { postMessage: (m: Answer | 'none') => void; onmessage: ((e: MessageEvent) => void) | null };
let core: SpaceCore | null = null;
port.onmessage = (e: MessageEvent<Word | { canvas: OffscreenCanvas; setup: SpaceSetup }>) => {
  if ('canvas' in e.data) {
    core = createSpace(e.data.canvas, e.data.setup, (a) => port.postMessage(a));
    if (!core) port.postMessage('none');
  } else core?.hear(e.data);
};
