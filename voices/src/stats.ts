// Measures the phone. Nothing here is sent anywhere; the player copies the result if they want to share it.
export class Stats {
  private f: number[] = []; private started = performance.now(); private hidden = 0; private hid = 0;
  battery: { from: number; now: number; charging: boolean } | null = null;
  gps = { fixes: 0, thrown: 0, acc: [] as number[], gap: 0, last: 0 }; track: { t: number; lat: number; lng: number; acc: number }[] = [];
  buildMs = 0; loadMs = 0; error = '';
  constructor() {
    document.addEventListener('visibilitychange', () => { const n = performance.now(); if (document.hidden) this.hid = n; else if (this.hid) { this.hidden += n - this.hid; this.hid = 0; } });
    (navigator as any).getBattery?.().then((b: any) => { const g = () => { this.battery = { from: this.battery?.from ?? b.level, now: b.level, charging: b.charging || !!this.battery?.charging }; }; g(); b.onlevelchange = b.onchargingchange = g; }).catch(() => {});
  }
  reset() { this.f = []; this.started = performance.now(); this.hidden = 0; if (this.battery) { this.battery.from = this.battery.now; } }
  frame(ms: number) { if (ms < 1000) this.f.push(ms); if (this.f.length > 200000) this.f.splice(0, 50000); }
  sum() {
    const s = [...this.f].sort((a, b) => a - b), n = s.length || 1, q = (k: number) => s[Math.min(n - 1, Math.floor(n * k))] ?? 0;
    return { minutes: (performance.now() - this.started - this.hidden) / 60000, frames: s.length, fps: 1000 / (s.reduce((a, b) => a + b, 0) / n || 1), p95: q(.95), smooth: s.filter(v => v <= 34).length / n };
  }
}
