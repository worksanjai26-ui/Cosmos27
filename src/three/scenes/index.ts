/* One scene per event, keyed by the event's id in src/App.tsx (HEROES), and the food page's meal. An event without
   an entry here shows its arena's planet instead. */
import type { SceneBuilder } from '../kit';
import { hackathon } from './hackathon';
import { paper } from './paper';
import { project } from './project';
import { posterScene } from './poster';
import { pitch } from './pitch';
import { cybermotion } from './cybermotion';
import { dataverse } from './dataverse';
import { freefire } from './freefire';
import { auction } from './auction';
import { photography } from './photography';
import { meal } from './meal';

export const SCENES: Record<string, SceneBuilder> = {
  hackathon,
  paper,
  project,
  poster: posterScene,
  'presentation-4': pitch,
  'workshop-core': cybermotion,
  'workshop-track-2': dataverse,
  gaming: freefire,
  'quiz-fun': auction,
  photography,
  // not an event: the food page
  meal
};
