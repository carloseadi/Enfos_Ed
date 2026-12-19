window.ENFOS = window.ENFOS || {};

(function () {
  class AudioEngine {
    constructor() {
      this.ctx = null;
      this.muted = false;
      this.lastPlay = {};
    }

    unlock() {
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (AC) this.ctx = new AC();
      }
      if (this.ctx && this.ctx.state === "suspended") {
        this.ctx.resume().catch(() => {});
      }
    }

    canPlay(key, minGap = 0.055) {
      if (this.muted || !this.ctx || this.ctx.state !== "running") return false;
      const now = this.ctx.currentTime;
      if (this.lastPlay[key] && now - this.lastPlay[key] < minGap) return false;
      this.lastPlay[key] = now;
      return true;
    }

    tone(freq1, freq2, dur, type = "sine", vol = 0.08, delay = 0) {
      if (!this.ctx || this.muted) return;
      const t = this.ctx.currentTime + delay;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(Math.max(30, freq1), t);
      if (freq2 !== null && freq2 !== freq1) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq2), t + dur);
      }
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(vol, t + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + dur + 0.02);
    }

    noise(dur, freq = 900, vol = 0.06, q = 1.2) {
      if (!this.ctx || this.muted) return;
      const len = Math.floor(this.ctx.sampleRate * dur);
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      const filter = this.ctx.createBiquadFilter();
      filter.type = "bandpass";
      filter.frequency.value = freq;
      filter.Q.value = q;
      const gain = this.ctx.createGain();
      const t = this.ctx.currentTime;
      gain.gain.setValueAtTime(vol, t);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.ctx.destination);
      src.start(t);
    }

    play(name) {
      switch (name) {
        case "swing":
          if (!this.canPlay("swing", 0.08)) return;
          this.noise(0.08, 650, 0.05, 1.5);
          this.tone(240, 120, 0.08, "triangle", 0.05);
          break;
        case "arrow":
          if (!this.canPlay("arrow", 0.07)) return;
          this.tone(520, 220, 0.08, "triangle", 0.055);
          this.noise(0.06, 2200, 0.03, 2);
          break;
        case "bullet":
          if (!this.canPlay("bullet", 0.07)) return;
          this.noise(0.09, 1400, 0.08, 0.8);
          this.tone(280, 70, 0.09, "sawtooth", 0.06);
          break;
        case "bolt":
          if (!this.canPlay("bolt", 0.07)) return;
          this.tone(860, 260, 0.09, "sawtooth", 0.045);
          break;
        case "crit":
          if (!this.canPlay("crit", 0.09)) return;
          this.tone(680, 1080, 0.12, "triangle", 0.07);
          this.tone(180, 95, 0.1, "sawtooth", 0.06);
          break;
        case "fire":
          if (!this.canPlay("fire", 0.09)) return;
          this.noise(0.24, 420, 0.09, 0.7);
          this.tone(200, 65, 0.24, "sawtooth", 0.06);
          break;
        case "ice":
          if (!this.canPlay("ice", 0.09)) return;
          this.tone(1200, 620, 0.16, "sine", 0.065);
          this.tone(1850, 940, 0.12, "triangle", 0.045, 0.03);
          break;
        case "lightning":
          if (!this.canPlay("lightning", 0.08)) return;
          this.noise(0.16, 2800, 0.085, 0.6);
          this.tone(540, 110, 0.18, "sawtooth", 0.065);
          break;
        case "holy":
          if (!this.canPlay("holy", 0.1)) return;
          this.tone(440, 440, 0.25, "sine", 0.055);
          this.tone(660, 660, 0.28, "triangle", 0.05, 0.04);
          this.tone(880, 880, 0.35, "sine", 0.045, 0.08);
          break;
        case "shadow":
          if (!this.canPlay("shadow", 0.09)) return;
          this.tone(220, 92, 0.22, "sawtooth", 0.06);
          this.tone(155, 65, 0.26, "triangle", 0.05, 0.04);
          break;
        case "nature":
          if (!this.canPlay("nature", 0.1)) return;
          this.tone(330, 520, 0.22, "sine", 0.055);
          this.noise(0.15, 1600, 0.04, 1.8);
          break;
        case "heal":
          if (!this.canPlay("heal", 0.14)) return;
          this.tone(523, 659, 0.16, "sine", 0.055);
          this.tone(659, 784, 0.2, "sine", 0.05, 0.08);
          break;
        case "ult":
          if (!this.canPlay("ult", 0.25)) return;
          this.tone(110, 48, 0.55, "sawtooth", 0.095);
          this.tone(220, 440, 0.45, "triangle", 0.075, 0.03);
          this.tone(440, 880, 0.5, "sine", 0.065, 0.08);
          this.noise(0.35, 600, 0.08, 0.6);
          break;
        case "kill":
          if (!this.canPlay("kill", 0.06)) return;
          this.tone(340, 140, 0.08, "triangle", 0.04);
          break;
        case "coin":
          if (!this.canPlay("coin", 0.07)) return;
          this.tone(1180, 1180, 0.07, "sine", 0.05);
          this.tone(1560, 1560, 0.12, "sine", 0.05, 0.055);
          break;
        case "buy":
          if (!this.canPlay("buy", 0.08)) return;
          this.tone(587, 587, 0.09, "triangle", 0.065);
          this.tone(880, 880, 0.16, "sine", 0.065, 0.07);
          break;
        case "combine":
          if (!this.canPlay("combine", 0.1)) return;
          this.tone(523, 523, 0.12, "triangle", 0.065);
          this.tone(659, 659, 0.12, "triangle", 0.065, 0.07);
          this.tone(784, 784, 0.14, "triangle", 0.065, 0.14);
          this.tone(1046, 1046, 0.3, "sine", 0.075, 0.21);
          break;
        case "levelup":
          if (!this.canPlay("levelup", 0.2)) return;
          this.tone(392, 392, 0.14, "triangle", 0.07);
          this.tone(523, 523, 0.14, "triangle", 0.07, 0.09);
          this.tone(659, 659, 0.16, "triangle", 0.07, 0.18);
          this.tone(784, 784, 0.35, "sine", 0.08, 0.27);
          break;
        case "wave":
          if (!this.canPlay("wave", 0.3)) return;
          this.tone(147, 147, 0.45, "sawtooth", 0.055);
          this.tone(220, 220, 0.5, "sawtooth", 0.045, 0.04);
          break;
        case "boss":
          if (!this.canPlay("boss", 0.4)) return;
          this.tone(98, 72, 0.7, "sawtooth", 0.08);
          this.tone(146, 110, 0.75, "sawtooth", 0.06, 0.08);
          break;
        case "life_lost":
          if (!this.canPlay("life_lost", 0.18)) return;
          this.tone(220, 110, 0.36, "sawtooth", 0.09);
          this.tone(165, 82, 0.42, "triangle", 0.075, 0.05);
          break;
        case "victory":
          [523, 659, 784, 1046].forEach((f, i) => this.tone(f, f, 0.36, "triangle", 0.08, i * 0.13));
          break;
        case "defeat":
          [262, 220, 196, 130].forEach((f, i) => this.tone(f, f * 0.96, 0.42, "sawtooth", 0.065, i * 0.18));
          break;
        case "error":
          if (!this.canPlay("error", 0.12)) return;
          this.tone(190, 140, 0.12, "square", 0.04);
          break;
      }
    }
  }

  window.ENFOS.AudioEngine = AudioEngine;
})();
