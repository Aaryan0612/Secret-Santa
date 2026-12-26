// Custom Christmas Audio Engine — uses the family's own tracks in /public/audio/
//   - Main background music: /audio/secret-santa.mp3 (starts on "Light the Candle", loops)
//   - Entered into vault:    /audio/sleigh-arrival.mp3 (plays cleanly on entry, then hands back to bg)
//   - Inside any letter:     /audio/silent-letter.mp3 (crossfades in while reading/writing, loops)
// Layered with subtle non-musical tactile foley only (match strike, paper rustle, wax drop, stamp thud, seal crack)
// so nothing ever clashes harmonically with the custom music.

type TrackKey = 'bg' | 'vault' | 'letter';

const AUDIO_BASE =
  'https://yechnycytrywrdpermuq.supabase.co/storage/v1/object/public/audio';

const TRACK_SRC: Record<TrackKey, string> = {
  bg: `${AUDIO_BASE}/secret-santa.mp3`,
  vault: `${AUDIO_BASE}/sleigh-arrival.mp3`,
  letter: `${AUDIO_BASE}/silent-letter.mp3`,
};

const TRACK_TARGET_VOL: Record<TrackKey, number> = {
  bg: 0.62,
  vault: 0.85,
  letter: 0.78,
};

class VaultSoundEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private tracks: Partial<Record<TrackKey, HTMLAudioElement>> = {};
  private fades: Partial<Record<TrackKey, number>> = {};
  private activeScene: 'welcome' | 'vault' | 'letter' = 'welcome';
  private initialized = false;

  private ensureTracks() {
    if (typeof window === 'undefined' || this.initialized) return;
    this.initialized = true;

    (['bg', 'vault', 'letter'] as TrackKey[]).forEach((key) => {
      const el = new Audio(TRACK_SRC[key]);
      el.preload = 'auto';
      el.loop = key !== 'vault';
      el.volume = 0;
      el.setAttribute('playsinline', '');
      this.tracks[key] = el;
    });

    // When "Sleigh Arrival" finishes playing in the vault, gently bring back the main bg music
    const vaultEl = this.tracks.vault;
    if (vaultEl) {
      vaultEl.addEventListener('ended', () => {
        if (this.activeScene === 'vault') {
          this.fadeTo('bg', TRACK_TARGET_VOL.bg, 1400, true);
        }
      });
    }
  }

  private ensureFoleyCtx() {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const Ctx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!Ctx) return;
      this.ctx = new Ctx();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.82;
      this.master.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  private clearFade(key: TrackKey) {
    const id = this.fades[key];
    if (id !== undefined) {
      window.clearInterval(id);
      delete this.fades[key];
    }
  }

  private fadeTo(
    key: TrackKey,
    targetVol: number,
    durationMs: number,
    ensurePlaying = false,
    restart = false,
    pauseWhenZero = true
  ) {
    this.ensureTracks();
    const el = this.tracks[key];
    if (!el) return;

    this.clearFade(key);

    if (restart) {
      try {
        el.currentTime = 0;
      } catch {
        // Ignore seek error before metadata loads
      }
    }

    if (ensurePlaying && (el.paused || restart)) {
      el.play().catch(() => {});
    }

    const startVol = el.volume;
    const delta = targetVol - startVol;
    if (Math.abs(delta) < 0.004 || durationMs <= 0) {
      el.volume = Math.max(0, Math.min(1, targetVol));
      if (targetVol === 0 && pauseWhenZero) el.pause();
      return;
    }

    const stepMs = 35;
    const steps = Math.max(1, Math.round(durationMs / stepMs));
    let current = 0;

    this.fades[key] = window.setInterval(() => {
      current += 1;
      const t = Math.min(1, current / steps);
      // Smooth ease-in-out curve for musical crossfades
      const eased = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
      el.volume = Math.max(0, Math.min(1, startVol + delta * eased));
      if (t >= 1) {
        this.clearFade(key);
        el.volume = Math.max(0, Math.min(1, targetVol));
        if (targetVol === 0 && pauseWhenZero) {
          el.pause();
        }
      }
    }, stepMs);
  }

  unlock() {
    this.ensureTracks();
    this.ensureFoleyCtx();
  }

  /**
   * Called on the "Light the Candle" user gesture.
   * Plays subtle match strike foley and fades in the main bg track (Secret Santa.wav).
   */
  playCandleStrike() {
    this.unlock();
    this.activeScene = 'welcome';

    // Crisp non-musical match flare foley
    if (this.ctx && this.master) {
      try {
        const now = this.ctx.currentTime;
        const src = this.ctx.createBufferSource();
        src.buffer = this.noiseBuffer(0.28);
        const bp = this.ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(2200, now);
        bp.frequency.exponentialRampToValueAtTime(3800, now + 0.07);
        bp.frequency.exponentialRampToValueAtTime(680, now + 0.28);
        bp.Q.value = 1.25;
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.0001, now);
        g.gain.linearRampToValueAtTime(0.24, now + 0.025);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.28);
        src.connect(bp);
        bp.connect(g);
        g.connect(this.master);
        src.start(now);
      } catch {
        // Ignore foley error
      }
    }

    // Start main background music ("Secret Santa")
    this.fadeTo('vault', 0, 400);
    this.fadeTo('letter', 0, 400);
    this.fadeTo('bg', TRACK_TARGET_VOL.bg, 950, true, false);
  }

  /**
   * Called when clicking "Enter the Wish Vault".
   * Crossfades from main bg music into "Sleigh Arrival".
   * Once "Sleigh Arrival" finishes, main bg music gently returns.
   */
  playCandleSnuff() {
    this.ensureFoleyCtx();
    this.activeScene = 'welcome';
    if (this.ctx && this.master) {
      try {
        const now = this.ctx.currentTime;
        const src = this.ctx.createBufferSource();
        src.buffer = this.noiseBuffer(0.42);
        const lp = this.ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(1400, now);
        lp.frequency.exponentialRampToValueAtTime(240, now + 0.42);
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.0001, now);
        g.gain.linearRampToValueAtTime(0.18, now + 0.04);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.42);
        src.connect(lp);
        lp.connect(g);
        g.connect(this.master);
        src.start(now);
      } catch {
        // Ignore foley error
      }
    }
    this.fadeTo('bg', 0, 1200, false, false, false);
  }

  enterVault() {
    this.unlock();
    this.activeScene = 'vault';
    this.fadeTo('letter', 0, 500);
    this.fadeTo('bg', 0, 650, false, false, false);
    this.fadeTo('vault', TRACK_TARGET_VOL.vault, 500, true, true);
  }

  /**
   * Called when returning from the Vault back to the Welcome screen.
   */
  enterWelcome() {
    this.unlock();
    this.activeScene = 'welcome';
    this.fadeTo('letter', 0, 500);
    this.fadeTo('vault', 0, 750);
    this.fadeTo('bg', TRACK_TARGET_VOL.bg, 950, true, false);
  }

  /**
   * Called when opening any letter (writing own wishes OR breaking seal as Secret Santa).
   * Smoothly crossfades to "Silent Letter" (looped).
   */
  enterLetter() {
    this.unlock();
    this.activeScene = 'letter';
    this.fadeTo('vault', 0, 650);
    this.fadeTo('bg', 0, 650, false, false, false);
    this.fadeTo('letter', TRACK_TARGET_VOL.letter, 700, true, true);
  }

  /**
   * Called when closing a letter modal back to the Correspondence Vault.
   * Restores main background music ("Secret Santa") smoothly.
   */
  leaveLetter() {
    this.unlock();
    this.activeScene = 'vault';
    this.fadeTo('letter', 0, 650);
    this.fadeTo('vault', 0, 300);
    this.fadeTo('bg', TRACK_TARGET_VOL.bg, 950, true, false);
  }

  private noiseBuffer(seconds: number): AudioBuffer {
    const ctx = this.ctx!;
    const len = Math.max(1, Math.floor(ctx.sampleRate * seconds));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buf;
  }

  playPaperRustle() {
    this.ensureFoleyCtx();
    if (!this.ctx || !this.master) return;
    try {
      const now = this.ctx.currentTime;
      const dur = 0.24;
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer(dur);
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(1600, now);
      bp.frequency.exponentialRampToValueAtTime(680, now + dur);
      bp.Q.value = 1.2;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.11, now + 0.04);
      g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
      src.connect(bp);
      bp.connect(g);
      g.connect(this.master);
      src.start(now);
    } catch {
      // Ignore foley error
    }
  }

  playWaxDrop() {
    this.ensureFoleyCtx();
    if (!this.ctx || !this.master) return;
    try {
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(290, now);
      osc.frequency.exponentialRampToValueAtTime(120, now + 0.09);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.14, now + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.11);
      osc.connect(g);
      g.connect(this.master);
      osc.start(now);
      osc.stop(now + 0.12);
    } catch {
      // Ignore foley error
    }
  }

  playWaxStamp() {
    this.ensureFoleyCtx();
    if (!this.ctx || !this.master) return;
    try {
      const now = this.ctx.currentTime;
      const sub = this.ctx.createOscillator();
      sub.type = 'triangle';
      sub.frequency.setValueAtTime(128, now);
      sub.frequency.exponentialRampToValueAtTime(34, now + 0.25);
      const sg = this.ctx.createGain();
      sg.gain.setValueAtTime(0.42, now);
      sg.gain.exponentialRampToValueAtTime(0.0001, now + 0.29);
      sub.connect(sg);
      sg.connect(this.master);
      sub.start(now);
      sub.stop(now + 0.31);
      navigator.vibrate?.([22]);
    } catch {
      // Ignore foley error
    }
  }

  playSealCrack() {
    this.ensureFoleyCtx();
    if (!this.ctx || !this.master) return;
    try {
      const now = this.ctx.currentTime;
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer(0.11);
      const hp = this.ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 1800;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.38, now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.11);
      src.connect(hp);
      hp.connect(g);
      g.connect(this.master);
      src.start(now);
      navigator.vibrate?.([10, 20, 28]);
    } catch {
      // Ignore foley error
    }
  }

  playWishSelected() {
    this.unlock();
    try {
      navigator.vibrate?.([14, 24, 14]);
    } catch {
      // Ignore vibrate error
    }
  }

  dispose() {
    (['bg', 'vault', 'letter'] as TrackKey[]).forEach((key) => {
      this.clearFade(key);
      const el = this.tracks[key];
      if (el) {
        el.pause();
        el.volume = 0;
      }
    });
  }
}

export const soundEngine = new VaultSoundEngine();
