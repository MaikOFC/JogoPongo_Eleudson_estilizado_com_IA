class SoundFX {
  private ctx: AudioContext | null = null;
  private enabled = true;
  private volume = 0.7;
  private musicGain: GainNode | null = null;
  private musicNodes: AudioScheduledSourceNode[] = [];

  public setEnabled(val: boolean): void {
    this.enabled = val;
    if (!val) {
      this.stopTetrisMusic();
    }
  }

  public setVolume(val: number): void {
    this.volume = Math.max(0, Math.min(1, val));
  }

  private getContext(): AudioContext | null {
    if (!this.enabled || this.volume <= 0.01 || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private tone(
    freq: number,
    duration: number,
    type: OscillatorType,
    baseVolume = 0.12,
    freqEnd?: number
  ): void {
    const ctx = this.getContext();
    if (!ctx) return;

    const effectiveVol = Math.max(0.002, baseVolume * this.volume);
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (freqEnd !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), now + duration);
    }

    gain.gain.setValueAtTime(effectiveVol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + duration);
  }

  public playUiBlip(): void {
    this.tone(540, 0.06, 'sine', 0.12, 680);
  }

  public playPaddleHit(rally: number): void {
    const base = Math.min(820, 320 + rally * 24);
    this.tone(base, 0.08, 'triangle', 0.16, base * 1.15);
  }

  public playSmashHit(): void {
    this.tone(680, 0.16, 'sawtooth', 0.18, 180);
    this.tone(980, 0.12, 'square', 0.1, 1320);
  }

  public playWallBounce(): void {
    this.tone(240, 0.055, 'sine', 0.11, 190);
  }

  public playShieldSave(): void {
    this.tone(520, 0.15, 'triangle', 0.16, 780);
  }

  public playShieldActivate(): void {
    // Discreet crystalline energy shield chime
    this.tone(392, 0.14, 'sine', 0.12, 587);
    setTimeout(() => this.tone(587, 0.18, 'triangle', 0.11, 880), 60);
    setTimeout(() => this.tone(1174, 0.16, 'sine', 0.06, 1318), 110);
  }

  public playPowerUp(): void {
    this.tone(440, 0.09, 'sine', 0.14, 660);
    setTimeout(() => this.tone(660, 0.12, 'sine', 0.14, 880), 65);
  }

  public playPetPlush(): void {
    // Cute soft plushie toy squeak ("barulho de pelúcia")
    this.tone(580, 0.075, 'sine', 0.15, 980);
    setTimeout(() => this.tone(860, 0.095, 'triangle', 0.13, 640), 70);
  }

  public playPetCatch(): void {
    this.tone(320, 0.11, 'sine', 0.16, 620);
  }

  public playPetSpit(): void {
    this.tone(860, 0.14, 'sawtooth', 0.17, 290);
    this.tone(540, 0.1, 'triangle', 0.14, 1140);
  }

  public playFrogRibbit(): void {
    this.tone(190, 0.07, 'sawtooth', 0.13, 340);
    setTimeout(() => this.tone(240, 0.09, 'triangle', 0.14, 420), 65);
  }

  public playLilyPadBounce(): void {
    this.tone(310, 0.08, 'sine', 0.13, 520);
  }

  public playConcreteWallHit(): void {
    this.tone(135, 0.12, 'triangle', 0.18, 65);
    this.tone(95, 0.1, 'square', 0.08, 55);
  }

  public playScore(isPlayer1: boolean): void {
    if (isPlayer1) {
      this.tone(440, 0.11, 'triangle', 0.16, 587);
      setTimeout(() => this.tone(587, 0.18, 'triangle', 0.16, 784), 90);
    } else {
      this.tone(330, 0.14, 'sawtooth', 0.13, 220);
      setTimeout(() => this.tone(220, 0.22, 'sawtooth', 0.13, 165), 110);
    }
  }

  public playVictory(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      setTimeout(() => this.tone(n, 0.18, 'triangle', 0.17), idx * 95);
    });
  }

  public stopTetrisMusic(): void {
    for (const node of this.musicNodes) {
      try {
        node.stop();
        node.disconnect();
      } catch {
        // Ignore already stopped nodes
      }
    }
    this.musicNodes = [];
    if (this.musicGain) {
      try {
        this.musicGain.disconnect();
      } catch {
        // Ignore
      }
      this.musicGain = null;
    }
  }

  /**
   * Plays a classic arcade Pinball start chime (plunger launch + sparkling
   * bell arpeggio) followed seamlessly by the iconic Tetris start theme.
   */
  public playTetrisIntro(): void {
    const ctx = this.getContext();
    if (!ctx) return;

    this.stopTetrisMusic();

    const master = ctx.createGain();
    master.gain.setValueAtTime(Math.max(0.01, 0.14 * this.volume), ctx.currentTime);
    master.connect(ctx.destination);
    this.musicGain = master;

    const startTime = ctx.currentTime + 0.02;

    // 1. Classic Pinball plunger spring launch + bumper pop
    const plunger = ctx.createOscillator();
    const plungerGain = ctx.createGain();
    plunger.type = 'sawtooth';
    plunger.frequency.setValueAtTime(150, startTime);
    plunger.frequency.exponentialRampToValueAtTime(640, startTime + 0.095);
    plungerGain.gain.setValueAtTime(0.001, startTime);
    plungerGain.gain.linearRampToValueAtTime(0.55, startTime + 0.015);
    plungerGain.gain.exponentialRampToValueAtTime(0.001, startTime + 0.12);
    plunger.connect(plungerGain);
    plungerGain.connect(master);
    plunger.start(startTime);
    plunger.stop(startTime + 0.13);
    this.musicNodes.push(plunger);

    // 2. Classic Pinball electromechanical chime bells (E5 -> G#5 -> B5 -> E6)
    const pinballBells: Array<[number, number, number]> = [
      [659.25, 0.06, 0.22], // E5
      [830.61, 0.16, 0.22], // G#5
      [987.77, 0.26, 0.22], // B5
      [1318.51, 0.36, 0.34], // E6
    ];
    for (const [freq, offset, dur] of pinballBells) {
      const t = startTime + offset;
      // Bell fundamental
      const bell = ctx.createOscillator();
      const bellGain = ctx.createGain();
      bell.type = 'sine';
      bell.frequency.setValueAtTime(freq, t);
      bellGain.gain.setValueAtTime(0.001, t);
      bellGain.gain.linearRampToValueAtTime(0.75, t + 0.008);
      bellGain.gain.exponentialRampToValueAtTime(0.001, t + dur);
      bell.connect(bellGain);
      bellGain.connect(master);
      bell.start(t);
      bell.stop(t + dur + 0.02);
      this.musicNodes.push(bell);

      // Bright metallic shimmer overtone
      const shimmer = ctx.createOscillator();
      const shimmerGain = ctx.createGain();
      shimmer.type = 'triangle';
      shimmer.frequency.setValueAtTime(freq * 2, t);
      shimmerGain.gain.setValueAtTime(0.001, t);
      shimmerGain.gain.linearRampToValueAtTime(0.32, t + 0.006);
      shimmerGain.gain.exponentialRampToValueAtTime(0.001, t + dur * 0.72);
      shimmer.connect(shimmerGain);
      shimmerGain.connect(master);
      shimmer.start(t);
      shimmer.stop(t + dur * 0.75);
      this.musicNodes.push(shimmer);
    }

    // 3. Iconic Tetris start theme (Korobeiniki opening motif)
    const tetrisStart = startTime + 0.58;
    const beat = 0.21; // crisp ~143 BPM eighth-note grid (quarter = 2*beat)
    const melody: Array<[number, number]> = [
      [659.25, 2], // E5
      [493.88, 1], // B4
      [523.25, 1], // C5
      [587.33, 2], // D5
      [523.25, 1], // C5
      [493.88, 1], // B4
      [440.0, 2],  // A4
      [440.0, 1],  // A4
      [523.25, 1], // C5
      [659.25, 2], // E5
      [587.33, 1], // D5
      [523.25, 1], // C5
      [493.88, 3], // B4.
      [523.25, 1], // C5
      [587.33, 2], // D5
      [659.25, 2], // E5
      [523.25, 2], // C5
      [440.0, 2],  // A4
      [440.0, 2.5], // A4
    ];

    const bass: Array<[number, number]> = [
      [164.81, 2], // E3
      [164.81, 2],
      [164.81, 2],
      [164.81, 2],
      [110.0, 2],  // A2
      [110.0, 2],
      [110.0, 2],
      [110.0, 2],
      [123.47, 2], // B2
      [123.47, 2],
      [164.81, 2],
      [164.81, 2],
      [130.81, 2], // C3
      [110.0, 2],  // A2
      [110.0, 2],
    ];

    let cursor = tetrisStart;
    for (const [freq, units] of melody) {
      const dur = units * beat;
      const osc = ctx.createOscillator();
      const env = ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(freq, cursor);

      env.gain.setValueAtTime(0.001, cursor);
      env.gain.linearRampToValueAtTime(0.55, cursor + 0.015);
      env.gain.setValueAtTime(0.45, cursor + dur * 0.72);
      env.gain.exponentialRampToValueAtTime(0.001, cursor + dur * 0.96);

      osc.connect(env);
      env.connect(master);
      osc.start(cursor);
      osc.stop(cursor + dur);
      this.musicNodes.push(osc);
      cursor += dur;
    }

    let bassCursor = tetrisStart;
    for (const [freq, units] of bass) {
      const dur = units * beat;
      const osc = ctx.createOscillator();
      const env = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, bassCursor);

      env.gain.setValueAtTime(0.001, bassCursor);
      env.gain.linearRampToValueAtTime(0.65, bassCursor + 0.015);
      env.gain.exponentialRampToValueAtTime(0.001, bassCursor + dur * 0.92);

      osc.connect(env);
      env.connect(master);
      osc.start(bassCursor);
      osc.stop(bassCursor + dur);
      this.musicNodes.push(osc);
      bassCursor += dur;
    }
  }

  public playTetrisMove(): void {
    this.tone(320, 0.035, 'square', 0.06, 360);
  }

  public playTetrisRotate(): void {
    this.tone(480, 0.055, 'triangle', 0.1, 640);
  }

  public playTetrisHardDrop(): void {
    this.tone(190, 0.09, 'triangle', 0.15, 75);
  }

  public playTetrisLineClear(lines: number): void {
    if (lines >= 4) {
      // TETRIS! 4-line fanfare
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((n, idx) => {
        setTimeout(() => this.tone(n, 0.14, 'square', 0.14), idx * 55);
      });
    } else {
      const base = 440 + lines * 110;
      this.tone(base, 0.12, 'triangle', 0.15, base * 1.45);
    }
  }

  public playTetrisGarbage(): void {
    this.tone(140, 0.13, 'sawtooth', 0.12, 85);
  }

  public playTetrisTopOut(): void {
    const notes = [440, 370, 293.66, 220];
    notes.forEach((n, idx) => {
      setTimeout(() => this.tone(n, 0.16, 'sawtooth', 0.14, n * 0.8), idx * 80);
    });
  }

  public playPinballStart(): void {
    const ctx = this.getContext();
    if (!ctx) return;

    this.stopTetrisMusic();
    const master = ctx.createGain();
    master.gain.setValueAtTime(Math.max(0.01, 0.15 * this.volume), ctx.currentTime);
    master.connect(ctx.destination);
    this.musicGain = master;

    const t0 = ctx.currentTime + 0.02;
    const plunger = ctx.createOscillator();
    const pGain = ctx.createGain();
    plunger.type = 'sawtooth';
    plunger.frequency.setValueAtTime(140, t0);
    plunger.frequency.exponentialRampToValueAtTime(680, t0 + 0.11);
    pGain.gain.setValueAtTime(0.001, t0);
    pGain.gain.linearRampToValueAtTime(0.55, t0 + 0.015);
    pGain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.14);
    plunger.connect(pGain);
    pGain.connect(master);
    plunger.start(t0);
    plunger.stop(t0 + 0.15);
    this.musicNodes.push(plunger);

    const bells: Array<[number, number, number]> = [
      [659.25, 0.08, 0.24],
      [830.61, 0.18, 0.24],
      [987.77, 0.28, 0.24],
      [1318.51, 0.38, 0.42],
      [1661.22, 0.50, 0.48],
    ];
    for (const [freq, offset, dur] of bells) {
      const t = t0 + offset;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.75, t + 0.008);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      osc.connect(g);
      g.connect(master);
      osc.start(t);
      osc.stop(t + dur + 0.02);
      this.musicNodes.push(osc);
    }
  }

  public playPinballBumper(): void {
    this.tone(880, 0.08, 'sine', 0.14, 1320);
    this.tone(180, 0.06, 'triangle', 0.14, 90);
  }

  public playPinballFlipper(): void {
    this.tone(240, 0.05, 'triangle', 0.14, 540);
    this.tone(620, 0.045, 'square', 0.06, 920);
  }

  public playPinballGravityFlip(toRight: boolean): void {
    if (toRight) {
      this.tone(330, 0.11, 'sine', 0.1, 660);
      setTimeout(() => this.tone(660, 0.09, 'triangle', 0.07, 990), 35);
    } else {
      this.tone(392, 0.11, 'sine', 0.1, 587);
      setTimeout(() => this.tone(587, 0.09, 'triangle', 0.07, 880), 35);
    }
  }

  private chompToggle = false;

  public playPacManChomp(): void {
    this.chompToggle = !this.chompToggle;
    if (this.chompToggle) {
      this.tone(420, 0.055, 'triangle', 0.085, 680);
    } else {
      this.tone(580, 0.055, 'triangle', 0.085, 360);
    }
  }

  public playPacManGhostBoost(): void {
    this.tone(520, 0.1, 'sawtooth', 0.14, 1240);
    setTimeout(() => this.tone(880, 0.14, 'square', 0.12, 1680), 65);
  }

  public playPacManCaught(): void {
    const notes = [622, 554, 493, 415, 349, 261];
    notes.forEach((n, idx) => {
      setTimeout(() => this.tone(n, 0.11, 'sawtooth', 0.13, n * 0.85), idx * 70);
    });
  }

  public playPacManIntro(): void {
    const ctx = this.getContext();
    if (!ctx) return;

    this.stopTetrisMusic();
    const master = ctx.createGain();
    master.gain.setValueAtTime(Math.max(0.01, 0.13 * this.volume), ctx.currentTime);
    master.connect(ctx.destination);
    this.musicGain = master;

    // Classic arcade Pac-Man-inspired start arpeggio motif
    const step = 0.095;
    const notes: Array<[number, number]> = [
      [493.88, 1], // B4
      [987.77, 1], // B5
      [739.99, 1], // F#5
      [622.25, 1], // D#5
      [987.77, 1], // B5
      [739.99, 1.5], // F#5
      [622.25, 1.5], // D#5
      [523.25, 1], // C5
      [1046.5, 1], // C6
      [783.99, 1], // G5
      [659.25, 1], // E5
      [1046.5, 1], // C6
      [783.99, 1.5], // G5
      [659.25, 1.5], // E5
    ];

    let cursor = ctx.currentTime + 0.02;
    for (const [freq, units] of notes) {
      const dur = units * step;
      const osc = ctx.createOscillator();
      const env = ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(freq, cursor);
      env.gain.setValueAtTime(0.001, cursor);
      env.gain.linearRampToValueAtTime(0.5, cursor + 0.01);
      env.gain.exponentialRampToValueAtTime(0.001, cursor + dur * 0.92);
      osc.connect(env);
      env.connect(master);
      osc.start(cursor);
      osc.stop(cursor + dur);
      this.musicNodes.push(osc);
      cursor += dur;
    }
  }
}

export const soundFX = new SoundFX();
