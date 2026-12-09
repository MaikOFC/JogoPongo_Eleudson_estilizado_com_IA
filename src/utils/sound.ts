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

  public playPowerUp(): void {
    this.tone(440, 0.09, 'sine', 0.14, 660);
    setTimeout(() => this.tone(660, 0.12, 'sine', 0.14, 880), 65);
  }

  public playPetCatch(): void {
    this.tone(320, 0.11, 'sine', 0.16, 620);
  }

  public playPetSpit(): void {
    this.tone(860, 0.14, 'sawtooth', 0.17, 290);
    this.tone(540, 0.1, 'triangle', 0.14, 1140);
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
   * Iconic classic Tetris start theme (Korobeiniki opening motif)
   * synthesized cleanly with square lead + triangle bass.
   */
  public playTetrisIntro(): void {
    const ctx = this.getContext();
    if (!ctx) return;

    this.stopTetrisMusic();

    const master = ctx.createGain();
    master.gain.setValueAtTime(Math.max(0.01, 0.13 * this.volume), ctx.currentTime);
    master.connect(ctx.destination);
    this.musicGain = master;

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

    let cursor = ctx.currentTime + 0.03;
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

    let bassCursor = ctx.currentTime + 0.03;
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
}

export const soundFX = new SoundFX();
