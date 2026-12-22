import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';

/**
 * Ambient sound system — fully synthesised in the browser (Web Audio API).
 * No audio files, no third-party music, no autoplay: sound starts only after
 * an explicit user action and the choice persists in localStorage.
 */
export type SfxKind = 'click' | 'hover' | 'confirm' | 'select' | 'open';

interface SoundContextValue {
  enabled: boolean;
  toggle: () => void;
  enable: () => void;
  disable: () => void;
  play: (kind: SfxKind) => void;
}

const SoundContext = createContext<SoundContextValue | null>(null);
const STORAGE_KEY = 'datavista.sound.v1';

interface AudioGraph {
  ctx: AudioContext;
  master: GainNode;
  stop: () => void;
}

function makeNoiseBuffer(ctx: AudioContext, seconds: number, brown: boolean): AudioBuffer {
  const length = Math.floor(ctx.sampleRate * seconds);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let last = 0;
  for (let i = 0; i < length; i++) {
    const white = Math.random() * 2 - 1;
    if (brown) {
      last = (last + 0.02 * white) / 1.02;
      data[i] = last * 3.5;
    } else {
      data[i] = white * 0.6;
    }
  }
  return buffer;
}

function buildGraph(ctx: AudioContext): AudioGraph {
  const master = ctx.createGain();
  master.gain.value = 0.0001;
  master.connect(ctx.destination);

  const sources: AudioScheduledSourceNode[] = [];
  const nodes: AudioNode[] = [];

  // 1 — Ocean swell: brown noise through a slowly moving low-pass filter.
  const oceanSrc = ctx.createBufferSource();
  oceanSrc.buffer = makeNoiseBuffer(ctx, 4, true);
  oceanSrc.loop = true;
  const oceanFilter = ctx.createBiquadFilter();
  oceanFilter.type = 'lowpass';
  oceanFilter.frequency.value = 520;
  oceanFilter.Q.value = 0.4;
  const oceanGain = ctx.createGain();
  oceanGain.gain.value = 0.2;
  const oceanLfo = ctx.createOscillator();
  oceanLfo.frequency.value = 0.09;
  const oceanLfoGain = ctx.createGain();
  oceanLfoGain.gain.value = 260;
  oceanLfo.connect(oceanLfoGain).connect(oceanFilter.frequency);
  const oceanSwell = ctx.createOscillator();
  oceanSwell.frequency.value = 0.13;
  const oceanSwellGain = ctx.createGain();
  oceanSwellGain.gain.value = 0.08;
  oceanSwell.connect(oceanSwellGain).connect(oceanGain.gain);
  oceanSrc.connect(oceanFilter).connect(oceanGain).connect(master);
  sources.push(oceanSrc, oceanLfo, oceanSwell);

  // 2 — Wind: thin band-passed noise.
  const windSrc = ctx.createBufferSource();
  windSrc.buffer = makeNoiseBuffer(ctx, 3, false);
  windSrc.loop = true;
  const windFilter = ctx.createBiquadFilter();
  windFilter.type = 'bandpass';
  windFilter.frequency.value = 720;
  windFilter.Q.value = 0.7;
  const windGain = ctx.createGain();
  windGain.gain.value = 0.035;
  const windLfo = ctx.createOscillator();
  windLfo.frequency.value = 0.06;
  const windLfoGain = ctx.createGain();
  windLfoGain.gain.value = 0.02;
  windLfo.connect(windLfoGain).connect(windGain.gain);
  windSrc.connect(windFilter).connect(windGain).connect(master);
  sources.push(windSrc, windLfo);

  // 3 — Warm pad: soft detuned chord (original, generated here).
  const padGain = ctx.createGain();
  padGain.gain.value = 0.032;
  const padFilter = ctx.createBiquadFilter();
  padFilter.type = 'lowpass';
  padFilter.frequency.value = 640;
  padFilter.Q.value = 0.3;
  padFilter.connect(padGain).connect(master);
  const freqs = [110, 164.81, 220, 277.18, 329.63];
  freqs.forEach((f, i) => {
    const osc = ctx.createOscillator();
    osc.type = i % 2 === 0 ? 'triangle' : 'sawtooth';
    osc.frequency.value = f;
    osc.detune.value = (i % 2 === 0 ? -1 : 1) * (4 + i * 1.5);
    const g = ctx.createGain();
    g.gain.value = i === 4 ? 0.22 : 0.4;
    osc.connect(g).connect(padFilter);
    osc.start();
    sources.push(osc);
  });
  const padLfo = ctx.createOscillator();
  padLfo.frequency.value = 0.045;
  const padLfoGain = ctx.createGain();
  padLfoGain.gain.value = 220;
  padLfo.connect(padLfoGain).connect(padFilter.frequency);
  padLfo.start();
  sources.push(padLfo);

  // start the looping noise sources
  oceanSrc.start();
  windSrc.start();
  nodes.push(master);

  return {
    ctx,
    master,
    stop: () => {
      sources.forEach((s) => {
        try {
          s.stop();
        } catch {
          /* already stopped */
        }
      });
      nodes.forEach((n) => {
        try {
          n.disconnect();
        } catch {
          /* ignore */
        }
      });
    },
  };
}

export function SoundProvider({ children }: { children: ReactNode }) {
  const [enabled, setEnabled] = useState(false);
  const graphRef = useRef<AudioGraph | null>(null);
  const enabledRef = useRef(false);

  const ensureGraph = useCallback((): AudioGraph | null => {
    if (typeof window === 'undefined') return null;
    if (graphRef.current) return graphRef.current;
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    try {
      const ctx = new Ctor();
      graphRef.current = buildGraph(ctx);
      return graphRef.current;
    } catch {
      return null;
    }
  }, []);

  // Restore the saved preference (audio still waits for a gesture).
  useEffect(() => {
    try {
      setEnabled(window.localStorage.getItem(STORAGE_KEY) === 'on');
    } catch {
      /* ignore */
    }
  }, []);

  useEffect(() => {
    enabledRef.current = enabled;
    const graph = graphRef.current;
    if (enabled) {
      const g = ensureGraph();
      if (g) {
        void g.ctx.resume().catch(() => undefined);
        const now = g.ctx.currentTime;
        g.master.gain.cancelScheduledValues(now);
        g.master.gain.setValueAtTime(Math.max(0.0001, g.master.gain.value), now);
        g.master.gain.exponentialRampToValueAtTime(0.85, now + 1.8);
      }
    } else if (graph) {
      const now = graph.ctx.currentTime;
      graph.master.gain.cancelScheduledValues(now);
      graph.master.gain.setValueAtTime(Math.max(0.0001, graph.master.gain.value), now);
      graph.master.gain.exponentialRampToValueAtTime(0.0001, now + 0.5);
    }
  }, [enabled, ensureGraph]);

  // If sound was left ON, unlock the audio context on the first gesture.
  useEffect(() => {
    const unlock = () => {
      if (enabledRef.current) {
        const g = ensureGraph();
        if (g) {
          void g.ctx.resume().catch(() => undefined);
          g.master.gain.setTargetAtTime(0.85, g.ctx.currentTime, 0.4);
        }
      }
    };
    window.addEventListener('pointerdown', unlock);
    window.addEventListener('keydown', unlock);
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
  }, [ensureGraph]);

  useEffect(
    () => () => {
      graphRef.current?.stop();
      graphRef.current?.ctx.close().catch(() => undefined);
      graphRef.current = null;
    },
    [],
  );

  const setPref = (on: boolean) => {
    setEnabled(on);
    try {
      window.localStorage.setItem(STORAGE_KEY, on ? 'on' : 'off');
    } catch {
      /* ignore */
    }
  };

  const enable = useCallback(() => setPref(true), []);
  const disable = useCallback(() => setPref(false), []);
  const toggle = useCallback(() => setEnabled((prev) => {
    const next = !prev;
    try {
      window.localStorage.setItem(STORAGE_KEY, next ? 'on' : 'off');
    } catch {
      /* ignore */
    }
    return next;
  }), []);

  const play = useCallback((kind: SfxKind) => {
    if (!enabledRef.current) return;
    const g = graphRef.current;
    if (!g) return;
    const { ctx, master } = g;
    const now = ctx.currentTime;
    const note = (freq: number, start: number, dur: number, gain: number, type: OscillatorType) => {
      const osc = ctx.createOscillator();
      const env = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now + start);
      env.gain.setValueAtTime(0.0001, now + start);
      env.gain.exponentialRampToValueAtTime(gain, now + start + 0.012);
      env.gain.exponentialRampToValueAtTime(0.0001, now + start + dur);
      osc.connect(env).connect(master);
      osc.start(now + start);
      osc.stop(now + start + dur + 0.05);
    };
    switch (kind) {
      case 'hover':
        note(1560, 0, 0.06, 0.045, 'sine');
        break;
      case 'click':
        note(880, 0, 0.08, 0.11, 'triangle');
        note(440, 0.02, 0.12, 0.07, 'sine');
        break;
      case 'select':
        note(660, 0, 0.09, 0.1, 'triangle');
        note(990, 0.07, 0.14, 0.08, 'sine');
        break;
      case 'open':
        note(392, 0, 0.14, 0.08, 'sine');
        note(587.33, 0.08, 0.2, 0.07, 'sine');
        break;
      case 'confirm':
        note(523.25, 0, 0.14, 0.1, 'triangle');
        note(659.25, 0.09, 0.16, 0.09, 'triangle');
        note(783.99, 0.18, 0.3, 0.1, 'sine');
        break;
    }
  }, []);

  const value = useMemo<SoundContextValue>(
    () => ({ enabled, toggle, enable, disable, play }),
    [enabled, toggle, enable, disable, play],
  );

  return <SoundContext.Provider value={value}>{children}</SoundContext.Provider>;
}

export function useSound(): SoundContextValue {
  const ctx = useContext(SoundContext);
  if (!ctx) throw new Error('useSound must be used inside <SoundProvider>');
  return ctx;
}
