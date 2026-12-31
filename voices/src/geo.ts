// Longitude and latitude to metres east and north of the region origin. Same maths as tools/voices/region.py.
export type XY = [number, number];
const A = 6378137, E2 = 6.69437999014e-3, R = Math.PI / 180;
const ecef = (lng: number, lat: number) => {
  const p = lat * R, l = lng * R, n = A / Math.sqrt(1 - E2 * Math.sin(p) ** 2);
  return [n * Math.cos(p) * Math.cos(l), n * Math.cos(p) * Math.sin(l), n * (1 - E2) * Math.sin(p)];
};
export function projector([lng0, lat0]: XY) {
  const o = ecef(lng0, lat0), p = lat0 * R, l = lng0 * R;
  return (lng: number, lat: number): XY => {
    const [x, y, z] = ecef(lng, lat).map((v, i) => v - o[i]);
    return [-Math.sin(l) * x + Math.cos(l) * y,
      -Math.sin(p) * Math.cos(l) * x - Math.sin(p) * Math.sin(l) * y + Math.cos(p) * z];
  };
}
export const dist = (a: XY, b: XY) => Math.hypot(a[0] - b[0], a[1] - b[1]);
/** Bearing from a to b in radians, clockwise from north. */
export const bearing = (a: XY, b: XY) => Math.atan2(b[0] - a[0], b[1] - a[1]);
export const turn = (from: number, to: number) => { const d = (to - from) % (2 * Math.PI); return d > Math.PI ? d - 2 * Math.PI : d < -Math.PI ? d + 2 * Math.PI : d; };
export const say = (m: number) => m < 950 ? `${Math.max(10, Math.round(m / 10) * 10)} m` : `${(m / 1000).toFixed(1)} km`;
/** Nearest point on segment ab to p, and how far along it is (0 to 1). */
export function project(p: XY, a: XY, b: XY): { at: XY; t: number; d: number } {
  const dx = b[0] - a[0], dy = b[1] - a[1], L = dx * dx + dy * dy;
  const t = L ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L)) : 0;
  const at: XY = [a[0] + dx * t, a[1] + dy * t];
  return { at, t, d: dist(p, at) };
}
