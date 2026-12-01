// All sound is synthesized with WebAudio inside this file — the game ships
// no audio files and makes no requests. A small bank of tone and noise
// voices: an axe chop, a pickup chirp, a craft knock, a wolf howl that
// bends downward, a heartbeat when health is low, and a bright fanfare
// when the beacon catches. Everything is fire-and-forget and safe to call
// before the first user gesture (it simply stays silent until then).

export class SoundBank {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.lastHowl = 0;
    this.lastHeartbeat = 0;
  }

  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.5;
    this.master.connect(this.ctx.destination);
  }

  tone(freqA, freqB, seconds, type, volume, delay = 0) {
    if (!this.ctx) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqA, t0);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqB), t0 + seconds);
    gain.gain.setValueAtTime(volume, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + seconds);
    osc.connect(gain); gain.connect(this.master);
    osc.start(t0); osc.stop(t0 + seconds + 0.02);
  }

  noise(seconds, volume, filterFreq, delay = 0) {
    if (!this.ctx) return;
    const t0 = this.ctx.currentTime + delay;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * seconds));
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass'; filter.frequency.value = filterFreq;
    const gain = this.ctx.createGain();
    gain.gain.value = volume;
    src.connect(filter); filter.connect(gain); gain.connect(this.master);
    src.start(t0);
  }

  chop() { this.noise(0.09, 0.5, 900); this.tone(180, 70, 0.08, 'square', 0.12); }
  mine() { this.tone(320, 140, 0.07, 'square', 0.2); this.noise(0.05, 0.3, 2400); }
  pickup() { this.tone(620, 940, 0.09, 'sine', 0.22); }
  craft() { this.tone(240, 240, 0.07, 'square', 0.25); this.tone(360, 360, 0.09, 'square', 0.25, 0.09); }
  eat() { this.tone(300, 210, 0.12, 'sine', 0.25); this.tone(340, 240, 0.12, 'sine', 0.22, 0.13); }
  hurt() { this.tone(220, 90, 0.18, 'sawtooth', 0.3); }
  swing() { this.noise(0.08, 0.25, 3200); }
  wolfHit() { this.tone(500, 180, 0.14, 'sawtooth', 0.28); }
  fire() { this.noise(0.3, 0.10, 500); }

  howl(now) {
    if (now - this.lastHowl < 6) return;
    this.lastHowl = now;
    this.tone(640, 380, 1.1, 'sine', 0.16);
    this.tone(648, 386, 1.1, 'sine', 0.10, 0.05);
  }

  heartbeat(now) {
    if (now - this.lastHeartbeat < 0.85) return;
    this.lastHeartbeat = now;
    this.tone(58, 40, 0.12, 'sine', 0.5);
    this.tone(52, 38, 0.10, 'sine', 0.4, 0.16);
  }

  fanfare() {
    const notes = [392, 523, 659, 784, 1046];
    notes.forEach((f, i) => this.tone(f, f, 0.34, 'triangle', 0.3, i * 0.13));
    this.noise(0.8, 0.06, 4000, 0.2);
  }

  perished() {
    this.tone(392, 392, 0.3, 'triangle', 0.25);
    this.tone(330, 330, 0.3, 'triangle', 0.25, 0.3);
    this.tone(262, 196, 0.7, 'triangle', 0.25, 0.6);
  }
}
