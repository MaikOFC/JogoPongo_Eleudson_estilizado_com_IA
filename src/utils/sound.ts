class SoundFX {
  private ctx: AudioContext | null = null;
  private enabled = true;

  public setEnabled(val: boolean): void {
    this.enabled = val;
  }

  private getContext(): AudioContext | null {
    if (!this.enabled || typeof window === 'undefined') return null;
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
    volume = 0.12,
    freqEnd?: number
  ): void {
    const ctx = this.getContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (freqEnd !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), now + duration);
    }

    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + duration);
  }

  public playPaddleHit(rally: number): void {
    const base = Math.min(820, 320 + rally * 24);
    this.tone(base, 0.08, 'triangle', 0.14, base * 1.15);
  }

  public playSmashHit(): void {
    this.tone(680, 0.16, 'sawtooth', 0.16, 180);
    this.tone(980, 0.12, 'square', 0.09, 1320);
  }

  public playWallBounce(): void {
    this.tone(240, 0.055, 'sine', 0.09, 190);
  }

  public playShieldSave(): void {
    this.tone(520, 0.15, 'triangle', 0.14, 780);
  }

  public playPowerUp(): void {
    this.tone(440, 0.09, 'sine', 0.12, 660);
    setTimeout(() => this.tone(660, 0.12, 'sine', 0.12, 880), 65);
  }

  public playPetCatch(): void {
    this.tone(320, 0.11, 'sine', 0.14, 620);
  }

  public playPetSpit(): void {
    this.tone(860, 0.14, 'sawtooth', 0.15, 290);
    this.tone(540, 0.1, 'triangle', 0.12, 1140);
  }

  public playScore(isPlayer1: boolean): void {
    if (isPlayer1) {
      this.tone(440, 0.11, 'triangle', 0.14, 587);
      setTimeout(() => this.tone(587, 0.18, 'triangle', 0.14, 784), 90);
    } else {
      this.tone(330, 0.14, 'sawtooth', 0.11, 220);
      setTimeout(() => this.tone(220, 0.22, 'sawtooth', 0.11, 165), 110);
    }
  }

  public playVictory(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      setTimeout(() => this.tone(n, 0.18, 'triangle', 0.15), idx * 95);
    });
  }
}

export const soundFX = new SoundFX();
