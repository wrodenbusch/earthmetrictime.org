// The Sun's position, from the equations of NOAA's solar calculator (after Jean Meeus,
// Astronomical Algorithms, 1991): declination, the equation of time, altitude and azimuth,
// sunrise and sunset. Accurate to about a minute of time for dates between 1800 and 2100.
// Times are Unix milliseconds (UTC); angles are degrees; longitude is positive east.

const RAD = Math.PI / 180;
const DAY_MS = 86_400_000;
const sin = (d) => Math.sin(d * RAD), cos = (d) => Math.cos(d * RAD), tan = (d) => Math.tan(d * RAD);
const mod = (a, n) => ((a % n) + n) % n;

export const jdFromMs = (ms) => ms / DAY_MS + 2440587.5;

/** Declination (degrees) and equation of time (minutes: apparent minus mean solar time). */
export function solar(ms) {
  const T = (jdFromMs(ms) - 2451545) / 36525;
  const L0 = mod(280.46646 + T * (36000.76983 + T * 0.0003032), 360);
  const M = 357.52911 + T * (35999.05029 - 0.0001537 * T);
  const e = 0.016708634 - T * (0.000042037 + 0.0000001267 * T);
  const C = sin(M) * (1.914602 - T * (0.004817 + 0.000014 * T)) + sin(2 * M) * (0.019993 - 0.000101 * T) + sin(3 * M) * 0.000289;
  const omega = 125.04 - 1934.136 * T;
  const lambda = L0 + C - 0.00569 - 0.00478 * sin(omega);
  const eps0 = 23 + (26 + (21.448 - T * (46.815 + T * (0.00059 - T * 0.001813))) / 60) / 60;
  const eps = eps0 + 0.00256 * cos(omega);
  const decl = Math.asin(sin(eps) * sin(lambda)) / RAD;
  const y = tan(eps / 2) ** 2;
  const eot = 4 / RAD * (y * sin(2 * L0) - 2 * e * sin(M) + 4 * e * y * sin(M) * cos(2 * L0)
    - 0.5 * y * y * sin(4 * L0) - 1.25 * e * e * sin(2 * M));
  return { decl, eot };
}

/**
 * Where the Sun stands for an observer. Returns altitude (geometric, degrees above the horizon),
 * azimuth (degrees clockwise from north), hour angle (degrees, 0 at local apparent noon,
 * positive in the afternoon) and apparent solar time (minutes after apparent midnight).
 */
export function position(ms, lat, lon) {
  const { decl, eot } = solar(ms);
  const utcMin = mod(ms, DAY_MS) / 60000;
  const tst = mod(utcMin + eot + 4 * lon, 1440);
  const ha = tst / 4 - 180;
  const cz = Math.min(1, Math.max(-1, sin(lat) * sin(decl) + cos(lat) * cos(decl) * cos(ha)));
  const alt = 90 - Math.acos(cz) / RAD;
  const az = mod(Math.atan2(sin(ha), cos(ha) * sin(lat) - tan(decl) * cos(lat)) / RAD + 180, 360);
  return { alt, az, ha, tst, decl, eot };
}

/** Local mean solar time at a longitude, minutes after mean midnight. */
export const meanSolarMin = (ms, lon) => mod(mod(ms, DAY_MS) / 60000 + 4 * lon, 1440);

/**
 * Sunrise, solar noon and sunset (Unix ms) for the solar day whose noon is nearest `ms` at that
 * longitude. Sunrise and sunset use the standard altitude −0.833° (refraction and the Sun's
 * radius). In polar day or night, rise and set are null and `polar` says which.
 */
export function sunTimes(ms, lat, lon) {
  // Start from the UTC day that holds this place's mean noon nearest `ms`.
  const meanNoon = (base) => base + (720 - 4 * lon) * 60000;
  let day = Math.floor(ms / DAY_MS) * DAY_MS;
  for (const d of [-DAY_MS, 0, DAY_MS]) if (Math.abs(meanNoon(day + d) - ms) < Math.abs(meanNoon(day) - ms)) day += d;
  const noonAt = (t) => day + (720 - 4 * lon - solar(t).eot) * 60000;
  let noon = noonAt(meanNoon(day));
  noon = noonAt(noon);
  const event = (sign) => {
    let t = noon;
    for (let i = 0; i < 3; i++) {
      const { decl } = solar(t);
      const c = (cos(90.833) - sin(lat) * sin(decl)) / (cos(lat) * cos(decl));
      if (c > 1) return 'night';
      if (c < -1) return 'day';
      const h0 = Math.acos(c) / RAD;
      t = noonAt(t) + sign * h0 * 4 * 60000;
    }
    return t;
  };
  const rise = event(-1), set = event(1);
  if (typeof rise === 'string' || typeof set === 'string') {
    const polar = typeof rise === 'string' ? rise : set;
    return { noon, rise: null, set: null, polar };
  }
  return { noon, rise, set, polar: null };
}

/** UTC ms for a given number of minutes of local apparent solar time on the day near `ms`. */
export function msAtApparent(ms, lon, tstMin) {
  let t = ms;
  for (let i = 0; i < 3; i++) {
    const { tst } = position(t, 0, lon);
    let d = tstMin - tst;
    if (d > 720) d -= 1440;
    if (d < -720) d += 1440;
    t += d * 60000;
  }
  return t;
}
