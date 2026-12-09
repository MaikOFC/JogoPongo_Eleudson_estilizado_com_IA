class SoundFX {
  private ctx: AudioContext | null = null;
  private enabled = true;
  private volume = 0.7;

  public setEnabled(val: boolean): void {
    this.enabled = val;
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

  public playPinballStart(): void {
    const melody: Array<[number, number, number]> = [
      [392.0, 0, 0.09],
      [493.88, 90, 0.09],
      [587.33, 180, 0.09],
      [783.99, 270, 0.12],
      [659.25, 400, 0.09],
      [783.99, 500, 0.09],
      [987.77, 600, 0.11],
      [1174.66, 720, 0.24],
    ];
    for (const [freq, delay, dur] of melody) {
      setTimeout(() => {
        this.tone(freq, dur, 'triangle', 0.16);
        this.tone(freq * 0.5, dur, 'sine', 0.08);
      }, delay);
    }
  }

  public playFlipper(): void {
    this.tone(180, 0.045, 'square', 0.1, 310);
  }

  public playBumperHit(): void {
    this.tone(740, 0.09, 'sine', 0.15, 1180);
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
}

export const soundFX = new SoundFX();
