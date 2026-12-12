// Procedural WebAudio sound for Lumen Hollow: no audio files, every cue is
// a short synthesized tone. The context is created lazily on the first user
// gesture so the page stays silent (and warning-free) until play begins.

export class SoundBank {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.master = null;
  }

  unlock() {
    if (this.ctx) {
      if (this.ctx.state === "suspended") this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.5;
    this.master.connect(this.ctx.destination);
  }

  tone(freq, dur, type, volume, slideTo) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type || "sine";
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    gain.gain.setValueAtTime(volume || 0.16, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  step() {
    this.tone(190 + Math.random() * 40, 0.05, "triangle", 0.045);
  }

  bump() {
    this.tone(96, 0.09, "square", 0.05, 70);
  }

  gem() {
    this.tone(1180, 0.16, "sine", 0.14, 1760);
    setTimeout(() => this.tone(1560, 0.2, "sine", 0.1, 2090), 55);
  }

  keyPickup() {
    const notes = [660, 880, 1100, 1320];
    notes.forEach((n, i) => {
      setTimeout(() => this.tone(n, 0.22, "triangle", 0.15), i * 80);
    });
  }

  gateOpen() {
    this.tone(220, 0.5, "sawtooth", 0.06, 440);
    setTimeout(() => this.tone(880, 0.45, "sine", 0.12, 1320), 160);
  }

  hurt() {
    this.tone(320, 0.28, "sawtooth", 0.14, 110);
  }

  portal() {
    const notes = [523, 659, 784, 1047];
    notes.forEach((n, i) => {
      setTimeout(() => this.tone(n, 0.34, "sine", 0.15), i * 110);
    });
  }

  victory() {
    const notes = [523, 659, 784, 1047, 784, 1047, 1319];
    notes.forEach((n, i) => {
      setTimeout(() => this.tone(n, 0.42, "triangle", 0.16), i * 150);
    });
  }

  click() {
    this.tone(740, 0.07, "triangle", 0.1, 980);
  }
}
