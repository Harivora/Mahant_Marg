/** Where the sun stands over Rajkot at any moment, by the standard NOAA formulas. */
export const RAJKOT = { lat: 22.2916, lng: 70.7932 };

const RAD = Math.PI / 180;

export interface SunPosition {
  /** Degrees above the horizon; negative after sunset */
  altitude: number;
  /** Degrees clockwise from north */
  azimuth: number;
}

export function sunAt(ms: number, lat = RAJKOT.lat, lng = RAJKOT.lng): SunPosition {
  const d = ms / 86_400_000 + 2440587.5 - 2451545;
  const g = (357.529 + 0.98560028 * d) * RAD;
  const q = 280.459 + 0.98564736 * d;
  const L = (q + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * RAD;
  const e = (23.439 - 0.00000036 * d) * RAD;
  const ra = Math.atan2(Math.cos(e) * Math.sin(L), Math.cos(L));
  const dec = Math.asin(Math.sin(e) * Math.sin(L));
  const gmst = (18.697374558 + 24.06570982441908 * d) % 24;
  const H = (gmst * 15 + lng) * RAD - ra;
  const la = lat * RAD;
  const alt = Math.asin(Math.sin(la) * Math.sin(dec) + Math.cos(la) * Math.cos(dec) * Math.cos(H));
  const az = Math.atan2(-Math.sin(H), Math.tan(dec) * Math.cos(la) - Math.sin(la) * Math.cos(H));
  return { altitude: alt / RAD, azimuth: ((az / RAD) % 360 + 360) % 360 };
}

/** The sun's upper edge touches the horizon here, allowing for the bending of light by the air. */
export const SUNRISE_ALTITUDE = -0.833;

export type SkyPhase = "sunrise" | "day" | "sunset" | "night";

/** What the sky is doing, for the small picture beside the clock. */
export function skyPhase(ms: number): SkyPhase {
  const { altitude, azimuth } = sunAt(ms);
  if (altitude > 6) return "day";
  if (altitude < -6) return "night";
  return azimuth < 180 ? "sunrise" : "sunset";
}

/** Lamps are lit from sunset until sunrise. */
export const isAfterDark = (ms: number): boolean => sunAt(ms).altitude < SUNRISE_ALTITUDE;
