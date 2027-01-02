/** A stadium made of filtered noise: no sound file, no download. It swells with the play and roars for a score. */
export class Crowd {
  private ctx: AudioContext | null = null;
  private bed: GainNode | null = null;
  private source: AudioBufferSourceNode | null = null;

  start(): void {
    if (this.ctx) return;
    try {
      const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      const ctx = new AC();
      const seconds = 4;
      const buffer = ctx.createBuffer(1, ctx.sampleRate * seconds, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      let low = 0;
      for (let i = 0; i < data.length; i++) {
        low = low * 0.97 + (Math.random() * 2 - 1) * 0.03;
        data[i] = low * 9 * (0.8 + 0.2 * Math.sin((i / data.length) * Math.PI * 6));
      }
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.loop = true;
      const band = ctx.createBiquadFilter();
      band.type = "bandpass";
      band.frequency.value = 620;
      band.Q.value = 0.5;
      const bed = ctx.createGain();
      bed.gain.value = 0.0001;
      source.connect(band).connect(bed).connect(ctx.destination);
      source.start();
      this.ctx = ctx;
      this.bed = bed;
      this.source = source;
      this.level(0.3);
    } catch {
      /* audio blocked */
    }
  }
  /** 0 = murmur, 1 = on their feet. */
  level(x: number): void {
    if (!this.ctx || !this.bed) return;
    this.bed.gain.setTargetAtTime(0.02 + 0.1 * x, this.ctx.currentTime, 0.35);
  }
  roar(mine: boolean): void {
    if (!this.ctx || !this.bed) return;
    const t = this.ctx.currentTime;
    this.bed.gain.cancelScheduledValues(t);
    this.bed.gain.setTargetAtTime(mine ? 0.42 : 0.16, t, 0.08);
    this.bed.gain.setTargetAtTime(0.05, t + 1.6, 0.9);
  }
  whistle(times = 1): void {
    if (!this.ctx) return;
    for (let i = 0; i < times; i++) {
      const t = this.ctx.currentTime + i * 0.34;
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      const wobble = this.ctx.createOscillator();
      const depth = this.ctx.createGain();
      o.frequency.value = 2650;
      wobble.frequency.value = 34;
      depth.gain.value = 90;
      wobble.connect(depth).connect(o.frequency);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.05, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.26);
      o.connect(g).connect(this.ctx.destination);
      o.start(t);
      wobble.start(t);
      o.stop(t + 0.28);
      wobble.stop(t + 0.28);
    }
  }
  stop(): void {
    try {
      this.source?.stop();
      void this.ctx?.close();
    } catch {
      /* already closed */
    }
    this.ctx = this.bed = this.source = null;
  }
}
