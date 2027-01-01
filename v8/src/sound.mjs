import { Sound as Base } from "../../v6/src/sound.mjs";
export class Sound extends Base {
  start() {
    super.start();
    if (!this.ctx || this.pulse) return;
    const ctx = this.ctx;
    this.pulse = ctx.createOscillator();
    this.pulse.type = "triangle";
    this.level = ctx.createGain();
    this.level.gain.value = 0;
    this.pulse.connect(this.level);
    this.level.connect(ctx.destination);
    this.pulse.start();
    this.tyres = ctx.createGain();
    this.tyres.gain.value = 0;
    const noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const source = ctx.createBufferSource();
    source.buffer = noise;
    source.loop = true;
    this.filter = ctx.createBiquadFilter();
    this.filter.type = "bandpass";
    this.filter.Q.value = 1;
    source.connect(this.filter);
    this.filter.connect(this.tyres);
    this.tyres.connect(ctx.destination);
    source.start();
  }
  update(g, enabled) {
    if (!this.ctx) return;
    const p = g.player,
      t = this.ctx.currentTime,
      live = enabled && !g.onFoot;
    const set = (param, value) => param.setTargetAtTime(value, t, 0.046);
    const strength = live && p.fuel ? 0.42 + 0.58 * Math.abs(p.throttle) : 0;
    const rpm = p.rpm || 0;
    const base = p.kind === "car" ? rpm / 30 : rpm / 60;
    set(this.gain.gain, strength * (p.kind === "auto" ? 0.043 : 0.024));
    set(this.level.gain, strength * (p.kind === "bike" ? 0.043 : 0.029));
    set(this.motor.frequency, base);
    set(this.pulse.frequency, base * (p.kind === "auto" ? 1.5 : 2));
    set(this.filter.frequency, 420 + (p.skid || 0) * 1190);
    set(
      this.tyres.gain,
      live
        ? 0.0009 * Math.abs(p.v) +
            (g.weather === "rain" ? 0.016 : 0) +
            0.075 * p.skid
        : 0,
    );
  }
}
