// Local synthetic effects. Audio is only initialised after a player gesture.
export class Sound {
  start() {
    if (!globalThis.AudioContext) return;
    if (!this.ctx) {
      this.ctx = new AudioContext();
      this.gain = this.ctx.createGain();
      this.gain.gain.value = 0;
      this.gain.connect(this.ctx.destination);
      const low = this.ctx.createBiquadFilter();
      low.frequency.value = 224;
      low.connect(this.gain);
      this.motor = this.ctx.createOscillator();
      this.motor.type = "sawtooth";
      this.motor.connect(low);
      this.motor.start();
    }
    if (this.ctx.state === "suspended") this.ctx.resume().catch(() => {});
  }
  update(g, enabled) {
    if (!this.ctx) return;
    const p = g.player,
      t = this.ctx.currentTime;
    this.gain.gain.setTargetAtTime(enabled && !g.onFoot ? 0.036 : 0, t, 0.05);
    const f = { bike: 58, auto: 39, car: 28 }[p.kind] || 30;
    this.motor.frequency.setTargetAtTime(
      f * (1 + (Math.abs(p.v) * 0.22) / Math.max(1, p.gear)),
      t,
      0.035,
    );
  }
  horn() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    for (const hz of [376, 482]) {
      const gain = this.ctx.createGain(),
        osc = this.ctx.createOscillator();
      osc.frequency.value = hz;
      osc.type = "triangle";
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      gain.gain.value = 0.11;
      gain.gain.setTargetAtTime(0, t + 0.22, 0.025);
      osc.start();
      osc.stop(t + 0.4);
    }
  }
}
