export const TAU = Math.PI * 2;
export const sat = (x) => Math.max(0, Math.min(1, x));
export const mix = (a, b, t) => a + (b - a) * t;
export const smooth = (t) => sat(t) ** 2 * (3 - 2 * sat(t));
export function stride(speed) {
  return mix(1.5, 3.08, smooth((speed - 1.82) / 4));
}
