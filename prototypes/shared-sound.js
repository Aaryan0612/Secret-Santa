/* Shared procedural Web Audio engine for The Christmas Wish Vault prototypes.
 * Pure Web Audio synthesis — zero copyrighted music, zero external assets.
 * Muted until the first user gesture ("Light the candle"), with remembered mute toggle.
 */
(function (global) {
  const MUTE_KEY = 'wish_vault_proto_muted_v1';

  class VaultAudio {
    constructor() {
      this.ctx = null;
      this.master = null;
      this.roomGain = null;
      this.windGain = null;
      this.windFilter = null;
      this.started = false;
      this.muted = false;
      this.lastBrushTime = 0;
      this.lastCrackleTime = 0;
      this.lastTickTime = 0;
      this.clockTickSide = 1;
      try {
        this.muted = localStorage.getItem(MUTE_KEY) === '1';
      } catch {}
    }

    unlock() {
      if (!this.ctx) {
        const Ctx = window.AudioContext || window.webkitAudioContext;
        if (!Ctx) return false;
        this.ctx = new Ctx();
        this.master = this.ctx.createGain();
        this.master.gain.value = this.muted ? 0 : 0.9;
        this.master.connect(this.ctx.destination);

        this.roomGain = this.ctx.createGain();
        this.roomGain.gain.value = 0.0001;
        this.roomGain.connect(this.master);

        this._startWindBed();
        this._startHearthBed();
        this.started = true;
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      if (this.roomGain) {
        this.roomGain.gain.cancelScheduledValues(this.ctx.currentTime);
        this.roomGain.gain.setTargetAtTime(1.0, this.ctx.currentTime, 0.45);
      }
      return true;
    }

    toggleMute() {
      this.muted = !this.muted;
      try {
        localStorage.setItem(MUTE_KEY, this.muted ? '1' : '0');
      } catch {}
      if (this.master && this.ctx) {
        this.master.gain.setTargetAtTime(this.muted ? 0 : 0.9, this.ctx.currentTime, 0.06);
      }
      return this.muted;
    }

    duck(amount = 0.25, holdSec = 0.28, restoreSec = 0.85) {
      if (!this.ctx || !this.roomGain) return;
      const now = this.ctx.currentTime;
      this.roomGain.gain.cancelScheduledValues(now);
      this.roomGain.gain.setTargetAtTime(amount, now, 0.04);
      this.roomGain.gain.setTargetAtTime(1.0, now + holdSec, restoreSec * 0.45);
    }

    _makeNoiseBuffer(seconds = 3, brown = true) {
      const sr = this.ctx.sampleRate;
      const len = Math.floor(sr * seconds);
      const buf = this.ctx.createBuffer(1, len, sr);
      const data = buf.getChannelData(0);
      let last = 0;
      for (let i = 0; i < len; i++) {
        const w = Math.random() * 2 - 1;
        if (brown) {
          last = (last + 0.025 * w) / 1.025;
          data[i] = last * 3.1;
        } else {
          data[i] = w;
        }
      }
      return buf;
    }

    _startWindBed() {
      const src = this.ctx.createBufferSource();
      src.buffer = this._makeNoiseBuffer(4, true);
      src.loop = true;

      this.windFilter = this.ctx.createBiquadFilter();
      this.windFilter.type = 'bandpass';
      this.windFilter.frequency.value = 185;
      this.windFilter.Q.value = 1.6;

      this.windGain = this.ctx.createGain();
      this.windGain.gain.value = 0.09;

      src.connect(this.windFilter);
      this.windFilter.connect(this.windGain);
      this.windGain.connect(this.roomGain);
      src.start();
    }

    _startHearthBed() {
      const src = this.ctx.createBufferSource();
      src.buffer = this._makeNoiseBuffer(3.5, true);
      src.loop = true;

      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 120;

      const g = this.ctx.createGain();
      g.gain.value = 0.14;

      src.connect(lp);
      lp.connect(g);
      g.connect(this.roomGain);
      src.start();
    }

    /* Called inside animation frame: updates wind swell, irregular fire crackles & faint clock tick */
    updateAmbience(windStrength, elapsedSec) {
      if (!this.started || !this.ctx || this.ctx.state !== 'running') return;
      const now = this.ctx.currentTime;
      const w = Math.min(1.5, Math.max(0, Math.abs(windStrength)));
      if (this.windFilter && this.windGain) {
        this.windFilter.frequency.setTargetAtTime(160 + w * 290, now, 0.18);
        this.windGain.gain.setTargetAtTime(0.065 + w * 0.13, now, 0.22);
      }

      // Irregular fireplace crackle pops panned toward right fire side
      if (elapsedSec - this.lastCrackleTime > 0.18 + Math.random() * 0.85) {
        this.lastCrackleTime = elapsedSec;
        if (Math.random() < 0.72) this._cracklePop();
      }

      // Faint antique clock tick every ~1s on left side
      if (elapsedSec - this.lastTickTime >= 1.0) {
        this.lastTickTime = elapsedSec;
        this._clockTick();
      }
    }

    _cracklePop() {
      const now = this.ctx.currentTime;
      const dur = 0.018 + Math.random() * 0.032;
      const buf = this._makeNoiseBuffer(dur, false);
      const src = this.ctx.createBufferSource();
      src.buffer = buf;

      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 950 + Math.random() * 2400;
      bp.Q.value = 2.2;

      const g = this.ctx.createGain();
      const amp = 0.04 + Math.random() * 0.085;
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(amp, now + 0.002);
      g.gain.exponentialRampToValueAtTime(0.0001, now + dur);

      const pan = this._panner(0.35 + Math.random() * 0.35);
      src.connect(bp);
      bp.connect(g);
      g.connect(pan);
      pan.connect(this.roomGain);
      src.start(now);
    }

    _clockTick() {
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      const base = this.clockTickSide > 0 ? 1120 : 940;
      this.clockTickSide *= -1;
      osc.frequency.setValueAtTime(base, now);
      osc.frequency.exponentialRampToValueAtTime(base * 0.4, now + 0.024);

      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.012, now + 0.002);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.028);

      const pan = this._panner(-0.55);
      osc.connect(g);
      g.connect(pan);
      pan.connect(this.roomGain);
      osc.start(now);
      osc.stop(now + 0.032);
    }

    _panner(panValue = 0) {
      if (this.ctx.createStereoPanner) {
        const p = this.ctx.createStereoPanner();
        p.pan.value = Math.max(-1, Math.min(1, panValue));
        return p;
      }
      return this.ctx.createGain();
    }

    playMatchStrike() {
      if (!this.started || !this.ctx) return;
      const now = this.ctx.currentTime;
      const dur = 0.28;
      const src = this.ctx.createBufferSource();
      src.buffer = this._makeNoiseBuffer(dur, false);

      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(2200, now);
      bp.frequency.exponentialRampToValueAtTime(4200, now + 0.08);
      bp.frequency.exponentialRampToValueAtTime(900, now + dur);
      bp.Q.value = 1.4;

      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.24, now + 0.035);
      g.gain.exponentialRampToValueAtTime(0.0001, now + dur);

      src.connect(bp);
      bp.connect(g);
      g.connect(this.master);
      src.start(now);
      this.playFlameHiss(0.65);
    }

    playFlameHiss(duration = 0.45) {
      if (!this.started || !this.ctx) return;
      const now = this.ctx.currentTime;
      const src = this.ctx.createBufferSource();
      src.buffer = this._makeNoiseBuffer(duration, false);

      const lp = this.ctx.createBiquadFilter();
      lp.type = 'bandpass';
      lp.frequency.setValueAtTime(620, now);
      lp.frequency.exponentialRampToValueAtTime(260, now + duration);
      lp.Q.value = 0.9;

      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.08, now + 0.06);
      g.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      const pan = this._panner(0.25);
      src.connect(lp);
      lp.connect(g);
      g.connect(pan);
      pan.connect(this.master);
      src.start(now);
    }

    playSnowBrush(speed, panX = 0) {
      if (!this.started || !this.ctx) return;
      const now = this.ctx.currentTime;
      if (now - this.lastBrushTime < 0.055) return;
      this.lastBrushTime = now;

      const s = Math.min(1, Math.max(0.15, speed / 22));
      const dur = 0.07 + Math.random() * 0.05;
      const src = this.ctx.createBufferSource();
      src.buffer = this._makeNoiseBuffer(dur, false);

      const hp = this.ctx.createBiquadFilter();
      hp.type = 'bandpass';
      hp.frequency.value = 2600 + s * 2200 + Math.random() * 500;
      hp.Q.value = 1.6;

      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.06 * s, now + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, now + dur);

      const pan = this._panner(panX);
      src.connect(hp);
      hp.connect(g);
      g.connect(pan);
      pan.connect(this.master);
      src.start(now);
    }

    playClumpPff(panX = 0, weight = 1) {
      if (!this.started || !this.ctx) return;
      const now = this.ctx.currentTime;
      const dur = 0.14;
      const src = this.ctx.createBufferSource();
      src.buffer = this._makeNoiseBuffer(dur, true);

      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(420 + Math.random() * 140, now);
      lp.frequency.exponentialRampToValueAtTime(140, now + dur);

      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.11 * Math.min(1.4, weight), now + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, now + dur);

      const pan = this._panner(panX);
      src.connect(lp);
      lp.connect(g);
      g.connect(pan);
      pan.connect(this.master);
      src.start(now);
    }

    playPaperRustle(intensity = 1, panX = 0) {
      if (!this.started || !this.ctx) return;
      const now = this.ctx.currentTime;
      const dur = 0.22 + Math.random() * 0.14;
      const src = this.ctx.createBufferSource();
      src.buffer = this._makeNoiseBuffer(dur, false);

      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(1350 + Math.random() * 450, now);
      bp.frequency.exponentialRampToValueAtTime(640, now + dur);
      bp.Q.value = 1.1;

      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.12 * intensity, now + 0.04);
      g.gain.exponentialRampToValueAtTime(0.0001, now + dur);

      const pan = this._panner(panX);
      src.connect(bp);
      bp.connect(g);
      g.connect(pan);
      pan.connect(this.master);
      src.start(now);
    }

    playWaxDrop(size = 1) {
      if (!this.started || !this.ctx) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      const pitch = 210 + (1 - size) * 90 + Math.random() * 28;
      osc.frequency.setValueAtTime(pitch * 1.4, now);
      osc.frequency.exponentialRampToValueAtTime(pitch * 0.58, now + 0.09);

      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.14 * size, now + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.11);

      osc.connect(g);
      g.connect(this.master);
      osc.start(now);
      osc.stop(now + 0.13);
    }

    playWoodCreak(pressure = 0.5) {
      if (!this.started || !this.ctx) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(76 + pressure * 24 + Math.random() * 8, now);
      osc.frequency.linearRampToValueAtTime(58 + pressure * 18, now + 0.16);

      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 340 + pressure * 260;
      bp.Q.value = 6.5;

      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.055 * (0.5 + pressure), now + 0.03);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.18);

      osc.connect(bp);
      bp.connect(g);
      g.connect(this.master);
      osc.start(now);
      osc.stop(now + 0.2);
    }

    playStampThud() {
      if (!this.started || !this.ctx) return;
      this.duck(0.18, 0.35, 1.1);
      const now = this.ctx.currentTime;

      // Deep walnut desk body impact
      const sub = this.ctx.createOscillator();
      sub.type = 'triangle';
      sub.frequency.setValueAtTime(118, now);
      sub.frequency.exponentialRampToValueAtTime(34, now + 0.26);

      const sg = this.ctx.createGain();
      sg.gain.setValueAtTime(0.45, now);
      sg.gain.exponentialRampToValueAtTime(0.0001, now + 0.32);

      sub.connect(sg);
      sg.connect(this.master);
      sub.start(now);
      sub.stop(now + 0.34);

      // Soft brass collar click
      const click = this.ctx.createOscillator();
      click.type = 'sine';
      click.frequency.setValueAtTime(520, now);
      click.frequency.exponentialRampToValueAtTime(190, now + 0.04);
      const cg = this.ctx.createGain();
      cg.gain.setValueAtTime(0.12, now);
      cg.gain.exponentialRampToValueAtTime(0.0001, now + 0.05);
      click.connect(cg);
      cg.connect(this.master);
      click.start(now);
      click.stop(now + 0.06);

      try {
        navigator.vibrate?.([22]);
      } catch {}
    }

    playStickyLift() {
      if (!this.started || !this.ctx) return;
      const now = this.ctx.currentTime;
      const dur = 0.18;
      const src = this.ctx.createBufferSource();
      src.buffer = this._makeNoiseBuffer(dur, false);
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(520, now);
      bp.frequency.exponentialRampToValueAtTime(1320, now + dur);
      bp.Q.value = 3.2;

      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.08, now + 0.04);
      g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
      src.connect(bp);
      bp.connect(g);
      g.connect(this.master);
      src.start(now);
    }

    playSealCrack() {
      if (!this.started || !this.ctx) return;
      this.duck(0.12, 0.42, 1.3);
      const now = this.ctx.currentTime;

      // Crisp dry fracture snap
      const dur = 0.09;
      const src = this.ctx.createBufferSource();
      src.buffer = this._makeNoiseBuffer(dur, false);

      const hp = this.ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 1900;

      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.36, now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + dur);

      src.connect(hp);
      hp.connect(g);
      g.connect(this.master);
      src.start(now);

      // Lower fracture body tick
      const body = this.ctx.createOscillator();
      body.type = 'square';
      body.frequency.setValueAtTime(280, now);
      body.frequency.exponentialRampToValueAtTime(75, now + 0.055);
      const bg = this.ctx.createGain();
      bg.gain.setValueAtTime(0.12, now);
      bg.gain.exponentialRampToValueAtTime(0.0001, now + 0.065);
      body.connect(bg);
      bg.connect(this.master);
      body.start(now);
      body.stop(now + 0.07);

      try {
        navigator.vibrate?.([10, 18, 28]);
      } catch {}
    }

    playCrumbTap(panX = 0, weight = 0.7) {
      if (!this.started || !this.ctx) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(680 + Math.random() * 520, now);
      osc.frequency.exponentialRampToValueAtTime(220, now + 0.032);

      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.065 * weight, now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.038);

      const pan = this._panner(panX);
      osc.connect(g);
      g.connect(pan);
      pan.connect(this.master);
      osc.start(now);
      osc.stop(now + 0.042);
    }

    playRevealChord() {
      if (!this.started || !this.ctx) return;
      // Sparse warm celesta / bell triad (D major add9) — no copyrighted melody
      const notes = [293.66, 369.99, 440.0, 659.25];
      notes.forEach((f, i) => {
        const start = this.ctx.currentTime + i * 0.095;
        const osc = this.ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(f, start);

        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.0001, start);
        g.gain.linearRampToValueAtTime(0.045, start + 0.04);
        g.gain.exponentialRampToValueAtTime(0.0001, start + 2.8);

        const pan = this._panner((i - 1.5) * 0.22);
        osc.connect(g);
        g.connect(pan);
        pan.connect(this.master);
        osc.start(start);
        osc.stop(start + 2.9);
      });
    }
  }

  global.vaultAudio = new VaultAudio();
})(window);
