import { useEffect, useMemo, useState } from 'react';
import { SOUNDTRACK, soundtrack, type SoundtrackState } from '../audio/soundtrack';

/**
 * Mount inside the 3D map page only. When `active` is true (authenticated map
 * session) the soundtrack starts from 00:00 and fades in. It fades out and stops
 * when the map unmounts or the user signs out.
 */
export function useSoundtrack(active: boolean) {
  const [state, setState] = useState<SoundtrackState>(() => soundtrack.getState());

  useEffect(() => {
    const unsubscribe = soundtrack.subscribe(() => setState(soundtrack.getState()));
    setState(soundtrack.getState());
    if (active) soundtrack.attach();
    else soundtrack.detach();
    return () => {
      unsubscribe();
      soundtrack.detach();
    };
  }, [active]);

  const actions = useMemo(
    () => ({
      play: () => void soundtrack.play(),
      pause: () => soundtrack.pause(),
      toggleMute: () => soundtrack.toggleMute(),
      setVolume: (value: number) => soundtrack.setVolume(value),
    }),
    [],
  );

  return { state, ...actions, title: SOUNDTRACK.title, artist: SOUNDTRACK.artist };
}
