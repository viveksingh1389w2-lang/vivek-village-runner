// Procedural Web Audio engine inspired by Indian folk music (bansuri flute + dholak rhythm) & village SFX

const WORLD_SCALES = {
  // Frequencies in Hz (Pentatonic / Raga-inspired warm melodies)
  rajasthan: [293.66, 329.63, 369.99, 440.0, 493.88, 587.33, 659.25], // Bhupali-like D
  punjab: [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33],    // Joyful C major pentatonic
  gujarat: [329.63, 369.99, 415.3, 493.88, 554.37, 659.25],          // Festive E
  himachal: [246.94, 293.66, 329.63, 369.99, 440.0, 493.88],         // Pahadi airy
  kerala: [220.0, 261.63, 293.66, 329.63, 392.0, 440.0],             // Lush A
  up: [293.66, 311.13, 369.99, 392.0, 440.0, 466.16, 587.33],        // Festive Bhairav hint
};

export class VillageAudio {
  constructor() {
    this.ctx = null;
    this.musicEnabled = true;
    this.sfxEnabled = true;
    this.isPlayingMusic = false;
    this.musicTimer = null;
    this.stepIdx = 0;
    this.worldKey = 'rajasthan';
    this.coinPitchStep = 0;
    this.lastCoinTime = 0;
    this.ambientTimer = null;
  }

  unlock() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  setPreferences({ music, sfx }) {
    if (typeof music === 'boolean') this.musicEnabled = music;
    if (typeof sfx === 'boolean') this.sfxEnabled = sfx;
    if (!this.musicEnabled) {
      this.stopMusic();
    }
  }

  setWorld(worldKey) {
    this.worldKey = worldKey || 'rajasthan';
  }

  startMusic() {
    if (!this.musicEnabled || this.isPlayingMusic) return;
    this.unlock();
    if (!this.ctx) return;
    this.isPlayingMusic = true;
    this.stepIdx = 0;

    const tick = () => {
      if (!this.isPlayingMusic || !this.musicEnabled || !this.ctx) return;
      if (this.ctx.state === 'running') {
        this._playMusicStep(this.stepIdx);
      }
      this.stepIdx = (this.stepIdx + 1) % 16;
      const tempo = this.worldKey === 'punjab' ? 165 : this.worldKey === 'himachal' ? 210 : 185;
      this.musicTimer = setTimeout(tick, tempo);
    };
    tick();

    // Subtle birds & distant cowbell ambience
    const ambTick = () => {
      if (!this.isPlayingMusic || !this.sfxEnabled || !this.ctx) return;
      if (this.ctx.state === 'running') {
        if (Math.random() < 0.55) this._playBirdChirp();
        else if (Math.random() < 0.45) this._playCowbell();
      }
      this.ambientTimer = setTimeout(ambTick, 2800 + Math.random() * 3500);
    };
    this.ambientTimer = setTimeout(ambTick, 1800);
  }

  stopMusic() {
    this.isPlayingMusic = false;
    if (this.musicTimer) {
      clearTimeout(this.musicTimer);
      this.musicTimer = null;
    }
    if (this.ambientTimer) {
      clearTimeout(this.ambientTimer);
      this.ambientTimer = null;
    }
  }

  _playMusicStep(step) {
    const t = this.ctx.currentTime;
    const scale = WORLD_SCALES[this.worldKey] || WORLD_SCALES.rajasthan;

    // Dholak bass (ge)
    if (step === 0 || step === 6 || step === 8 || step === 14) {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(step % 8 === 0 ? 112 : 96, t);
      osc.frequency.exponentialRampToValueAtTime(52, t + 0.14);
      gain.gain.setValueAtTime(0.11, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
      osc.connect(gain).connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + 0.19);
    }

    // Dholak treble tap (na / tin)
    if (step === 2 || step === 4 || step === 10 || step === 12 || step === 15) {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(step === 15 ? 420 : 340, t);
      osc.frequency.exponentialRampToValueAtTime(190, t + 0.06);
      gain.gain.setValueAtTime(0.045, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.07);
      osc.connect(gain).connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + 0.08);
    }

    // Tanpura-like warm drone on beat 0
    if (step === 0) {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 340;
      osc.frequency.value = scale[0] * 0.5;
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.028, t + 0.3);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 2.4);
      osc.connect(filter).connect(gain).connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + 2.5);
    }

    // Bansuri flute melody phrase
    const melody = [0, -1, 2, 3, -1, 4, 3, 2, 1, -1, 2, 4, 5, -1, 3, 2];
    const mIdx = melody[step];
    if (mIdx >= 0 && Math.random() > 0.14) {
      const freq = scale[mIdx % scale.length];
      const osc = this.ctx.createOscillator();
      const vibrato = this.ctx.createOscillator();
      const vibGain = this.ctx.createGain();
      const gain = this.ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      vibrato.frequency.value = 5.5;
      vibGain.gain.value = 3.5;
      vibrato.connect(vibGain).connect(osc.frequency);

      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.055, t + 0.045);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.32);

      osc.connect(gain).connect(this.ctx.destination);
      osc.start(t);
      vibrato.start(t);
      osc.stop(t + 0.34);
      vibrato.stop(t + 0.34);
    }
  }

  _playBirdChirp() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    const base = 1900 + Math.random() * 900;
    osc.frequency.setValueAtTime(base, t);
    osc.frequency.exponentialRampToValueAtTime(base * 1.4, t + 0.07);
    osc.frequency.exponentialRampToValueAtTime(base * 0.9, t + 0.13);
    gain.gain.setValueAtTime(0.001, t);
    gain.gain.linearRampToValueAtTime(0.018, t + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
    osc.connect(gain).connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 0.16);
  }

  _playCowbell() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    [540, 810].forEach((f, i) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.value = f;
      gain.gain.setValueAtTime(i === 0 ? 0.022 : 0.014, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.25);
      osc.connect(gain).connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + 0.27);
    });
  }

  playCoin() {
    if (!this.sfxEnabled) return;
    this.unlock();
    if (!this.ctx) return;
    const now = performance.now();
    if (now - this.lastCoinTime < 450) {
      this.coinPitchStep = Math.min(this.coinPitchStep + 1, 7);
    } else {
      this.coinPitchStep = 0;
    }
    this.lastCoinTime = now;

    const t = this.ctx.currentTime;
    const mult = Math.pow(1.06, this.coinPitchStep);
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(760 * mult, t);
    osc.frequency.exponentialRampToValueAtTime(1180 * mult, t + 0.09);
    gain.gain.setValueAtTime(0.095, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
    osc.connect(gain).connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 0.17);
  }

  playJump() {
    if (!this.sfxEnabled) return;
    this.unlock();
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(185, t);
    osc.frequency.exponentialRampToValueAtTime(440, t + 0.16);
    gain.gain.setValueAtTime(0.11, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
    osc.connect(gain).connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 0.19);
  }

  playSlide() {
    if (!this.sfxEnabled) return;
    this.unlock();
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const bufSize = Math.floor(this.ctx.sampleRate * 0.18);
    const buf = this.ctx.createBuffer(1, bufSize, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < bufSize; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / bufSize);
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(900, t);
    filter.frequency.exponentialRampToValueAtTime(280, t + 0.18);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.14, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
    src.connect(filter).connect(gain).connect(this.ctx.destination);
    src.start(t);
  }

  playLane() {
    if (!this.sfxEnabled) return;
    this.unlock();
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(260, t);
    osc.frequency.exponentialRampToValueAtTime(340, t + 0.06);
    gain.gain.setValueAtTime(0.05, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.07);
    osc.connect(gain).connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 0.08);
  }

  playFootstep() {
    if (!this.sfxEnabled || !this.ctx || this.ctx.state !== 'running') return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(88 + Math.random() * 20, t);
    osc.frequency.exponentialRampToValueAtTime(42, t + 0.045);
    gain.gain.setValueAtTime(0.025, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.05);
    osc.connect(gain).connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 0.055);
  }

  playPowerup() {
    if (!this.sfxEnabled) return;
    this.unlock();
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5].forEach((f, idx) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      const st = t + idx * 0.06;
      osc.frequency.setValueAtTime(f, st);
      gain.gain.setValueAtTime(0.09, st);
      gain.gain.exponentialRampToValueAtTime(0.001, st + 0.24);
      osc.connect(gain).connect(this.ctx.destination);
      osc.start(st);
      osc.stop(st + 0.25);
    });
  }

  playShieldBreak() {
    if (!this.sfxEnabled) return;
    this.unlock();
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(620, t);
    osc.frequency.exponentialRampToValueAtTime(140, t + 0.28);
    gain.gain.setValueAtTime(0.11, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
    osc.connect(gain).connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 0.31);
  }

  playCrash() {
    if (!this.sfxEnabled) return;
    this.unlock();
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(140, t);
    osc.frequency.exponentialRampToValueAtTime(34, t + 0.35);
    gain.gain.setValueAtTime(0.22, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.38);
    osc.connect(gain).connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 0.4);
  }

  playTrainHorn() {
    if (!this.sfxEnabled || !this.ctx || this.ctx.state !== 'running') return;
    const t = this.ctx.currentTime;
    [220, 277.18].forEach((f) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 820;
      osc.type = 'sawtooth';
      osc.frequency.value = f;
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.045, t + 0.08);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.68);
      osc.connect(filter).connect(gain).connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + 0.7);
    });
  }

  playClick() {
    if (!this.sfxEnabled) return;
    this.unlock();
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(520, t);
    osc.frequency.exponentialRampToValueAtTime(680, t + 0.04);
    gain.gain.setValueAtTime(0.055, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.05);
    osc.connect(gain).connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 0.06);
  }
}
