// Position fixes in, a calm walking figure out. GPS and the simulator both feed `fix`.
import { dist, turn, type XY } from './geo.ts';
export interface Fix { at: XY; acc: number; t: number; heading?: number; }
export class Player {
  pos: XY = [0, 0]; heading = 0; speed = 0; acc = 0; fixes = 0; jumped = false;
  private x = [0, 0, 0, 0]; private pp = 0; private pv = 0; private c = 0; private last = 0; private hist: [number, XY][] = []; private target: XY = [0, 0]; private vel: XY = [0, 0];
  still = true; lastFixAt = 0;
  place(at: XY, heading = this.heading) {
    this.pos = [...at]; this.target = [...at]; this.x = [at[0], at[1], 0, 0]; this.pp = 25; this.pv = 1; this.c = 0; this.vel = [0, 0]; this.speed = 0; this.heading = heading; this.last = 0; this.still = true; this.hist = [];
  }
  /** Returns false when the fix was thrown away. Times are in seconds. */
  fix(f: Fix): boolean {
    this.acc = f.acc;
    if (!this.fixes++) this.place(f.at);
    if (!this.last) { this.last = f.t; this.lastFixAt = f.t; return true; }
    const dt = f.t - this.last; if (dt <= 0) return false;
    const seen: XY = [this.x[0], this.x[1]];
    if (f.acc < 30 && dt < 10 && dist(f.at, seen) / dt > 12 + f.acc) return false;
    this.last = f.t; this.lastFixAt = f.t;
    // Constant-velocity Kalman filter; both axes share one covariance.
    const q = .08, r = Math.max(f.acc / 2, 2) ** 2;
    const k = this.x; k[0] += k[2] * dt; k[1] += k[3] * dt;
    let pp = this.pp + 2 * dt * this.c + dt * dt * this.pv + q * dt ** 3 / 3, c = this.c + dt * this.pv + q * dt * dt / 2, pv = this.pv + q * dt;
    const s = pp + r, g = pp / s, h = c / s;
    for (const i of [0, 1]) { const e = f.at[i] - k[i]; k[i] += g * e; k[i + 2] += h * e; }
    pv -= h * c; c -= g * c; pp -= g * pp; this.pp = pp; this.pv = pv; this.c = c;
    const v = Math.hypot(k[2], k[3]);
    // Standing still: over the last few seconds the filtered point went nowhere. Then hold until it clearly leaves.
    const now: XY = [k[0], k[1]]; this.hist.push([f.t, now]); while (this.hist[0][0] < f.t - 6) this.hist.shift();
    const span = f.t - this.hist[0][0], went = dist(this.hist[0][1], now);
    if (span >= 4 && went < .4 * span) this.still = true;
    else if (this.still && dist(this.target, now) > Math.min(12, Math.max(5, f.acc * .8))) this.still = false;
    if (!this.still) this.target = [k[0], k[1]];
    if (v > .8 && !this.still) this.want = Math.atan2(k[2], k[3]); else if (f.heading != null) this.want = f.heading;
    return true;
  }
  want: number | null = null;
  /** Direct control, used by practice mode. */
  drive(vx: number, vy: number, dt: number) {
    this.pos = [this.pos[0] + vx * dt, this.pos[1] + vy * dt]; this.target = [...this.pos]; this.speed = Math.hypot(vx, vy); this.vel = [0, 0];
    if (this.speed > .1) this.want = Math.atan2(vx, vy); this.turnTo(dt);
  }
  /** Follow the filtered position on a critically damped spring. */
  follow(dt: number) {
    if (dist(this.pos, this.target) > 60) { this.pos = [...this.target]; this.vel = [0, 0]; this.jumped = true; }
    const w = 1.6;
    for (const i of [0, 1]) { const a = w * w * (this.target[i] - this.pos[i]) - 2 * w * this.vel[i]; this.vel[i] += a * dt; this.pos[i] += this.vel[i] * dt; }
    this.speed = Math.hypot(...this.vel); if (this.speed < .15) this.speed = 0;
    this.turnTo(dt);
  }
  private turnTo(dt: number) { if (this.want != null) { const d = turn(this.heading, this.want), m = Math.PI * dt; this.heading += Math.max(-m, Math.min(m, d * Math.min(1, dt * 6))); } }
}
