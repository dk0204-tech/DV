import type { MissionId } from '../../data/events';

/** Imperative camera controls exposed by the /world map viewport. */
export interface MapHandle {
  zoomIn: () => void;
  zoomOut: () => void;
  reset: () => void;
  focus: (id: MissionId) => void;
}
