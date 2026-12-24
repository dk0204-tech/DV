/**
 * Shared weather state. Clear and cloudy are fully rendered in this phase; rain and
 * storm define the lighting / atmosphere / wind response so a later phase can add
 * precipitation and wet surfaces without changing the controller or its consumers.
 */
export type WeatherType = 'clear' | 'cloudy' | 'rain' | 'storm';

export interface WeatherPreset {
  label: string;
  /** Scales the base cloud cover of the time-of-day keyframes. */
  cloudScale: number;
  /** Pulls the fog distance in and slightly lifts near haze. */
  fogScale: number;
  sunScale: number;
  /** Ambient lift so cloudy skies do not turn muddy. */
  hemiScale: number;
  exposureScale: number;
  /** Wind multiplier for palm sway and cloud drift. */
  windScale: number;
  /** Water choppiness multiplier. */
  chopScale: number;
  /** Foundation for later precipitation rendering (not drawn in this phase). */
  precipitation: number;
  /** Foundation for later wet-road material response (not drawn in this phase). */
  wetness: number;
}

export const WEATHER: Record<WeatherType, WeatherPreset> = {
  clear: { label: 'Clear', cloudScale: 1, fogScale: 1, sunScale: 1, hemiScale: 1, exposureScale: 1, windScale: 1, chopScale: 1, precipitation: 0, wetness: 0 },
  cloudy: { label: 'Cloudy', cloudScale: 1.7, fogScale: 1.22, sunScale: 0.74, hemiScale: 1.06, exposureScale: 0.97, windScale: 1.18, chopScale: 1.22, precipitation: 0, wetness: 0 },
  rain: { label: 'Rain', cloudScale: 2.15, fogScale: 1.5, sunScale: 0.56, hemiScale: 1.02, exposureScale: 0.93, windScale: 1.45, chopScale: 1.55, precipitation: 0.55, wetness: 0.7 },
  storm: { label: 'Storm', cloudScale: 2.6, fogScale: 1.85, sunScale: 0.42, hemiScale: 0.95, exposureScale: 0.87, windScale: 1.9, chopScale: 2.0, precipitation: 1, wetness: 1 },
};

export const WEATHER_OPTIONS: WeatherType[] = ['clear', 'cloudy', 'rain', 'storm'];
