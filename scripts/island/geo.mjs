export const SIZE = 600; // satellite crop, in 10 m pixels
export const CENTRE = [6.8169, 73.20768]; // world origin: the middle of Baarah
/** Latitude/longitude to UTM zone 43N metres. */
export function utm(lat, lon, lon0 = 75) {
  const a = 6378137, f = 1 / 298.257223563, k = 0.9996, e2 = f * (2 - f), ep = e2 / (1 - e2), r = Math.PI / 180, p = lat * r;
  const N = a / Math.sqrt(1 - e2 * Math.sin(p) ** 2), T = Math.tan(p) ** 2, C = ep * Math.cos(p) ** 2, A = (lon - lon0) * r * Math.cos(p);
  const M = a * ((1 - e2 / 4 - 3 * e2 ** 2 / 64 - 5 * e2 ** 3 / 256) * p - (3 * e2 / 8 + 3 * e2 ** 2 / 32 + 45 * e2 ** 3 / 1024) * Math.sin(2 * p) + (15 * e2 ** 2 / 256 + 45 * e2 ** 3 / 1024) * Math.sin(4 * p) - (35 * e2 ** 3 / 3072) * Math.sin(6 * p));
  return [
    k * N * (A + (1 - T + C) * A ** 3 / 6 + (5 - 18 * T + T * T + 72 * C - 58 * ep) * A ** 5 / 120) + 5e5,
    k * (M + N * Math.tan(p) * (A * A / 2 + (5 - T + 9 * C + 4 * C * C) * A ** 4 / 24)),
  ];
}
