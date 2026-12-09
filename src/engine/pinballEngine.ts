import {
  Ball,
  PinballModeSnapshot,
  PinballModeState,
} from '../types/game';
import { soundFX } from '../utils/sound';

export function createPinballModeState(): PinballModeState {
  return {
    phase: 'ENTERING',
    transitionProgress: 0,
    phaseTimer: 0,
    timeRemaining: 18,
    score1: 0,
    score2: 0,
    bumpers: [
      { x: 480, y: 270, radius: 28, points: 100, color: '#F8FAFC', hitFlash: 0 },
      { x: 375, y: 165, radius: 22, points: 50, color: '#22D3EE', hitFlash: 0 },
      { x: 375, y: 375, radius: 22, points: 50, color: '#FACC15', hitFlash: 0 },
      { x: 585, y: 165, radius: 22, points: 50, color: '#F472B6', hitFlash: 0 },
      { x: 585, y: 375, radius: 22, points: 50, color: '#10B981', hitFlash: 0 },
    ],
    winner: null,
  };
}

export function stepPinballMode(
  pinball: PinballModeState,
  dt: number
): { completed: boolean; winner: 1 | 2 | null } {
  for (const b of pinball.bumpers) {
    if (b.hitFlash > 0) {
      b.hitFlash = Math.max(0, b.hitFlash - dt * 4.5);
    }
  }

  if (pinball.phase === 'ENTERING') {
    pinball.phaseTimer += dt;
    pinball.transitionProgress = Math.min(1, pinball.phaseTimer / 0.8);
    if (pinball.phaseTimer >= 0.8) {
      pinball.phase = 'PLAYING';
      pinball.phaseTimer = 0;
      pinball.transitionProgress = 1;
    }
    return { completed: false, winner: null };
  }

  if (pinball.phase === 'RESULT') {
    pinball.phaseTimer += dt;
    if (pinball.phaseTimer >= 1.5) {
      pinball.phase = 'EXITING';
      pinball.phaseTimer = 0;
    }
    return { completed: false, winner: pinball.winner };
  }

  if (pinball.phase === 'EXITING') {
    pinball.phaseTimer += dt;
    pinball.transitionProgress = Math.max(0, 1 - pinball.phaseTimer / 0.55);
    if (pinball.phaseTimer >= 0.55) {
      return { completed: true, winner: pinball.winner };
    }
    return { completed: false, winner: pinball.winner };
  }

  // PLAYING phase
  pinball.timeRemaining = Math.max(0, pinball.timeRemaining - dt);
  if (pinball.timeRemaining <= 0) {
    pinball.winner = pinball.score1 >= pinball.score2 ? 1 : 2;
    pinball.phase = 'RESULT';
    pinball.phaseTimer = 0;
  }

  return { completed: false, winner: pinball.winner };
}

export function collideBallWithPinballBumpers(
  pinball: PinballModeState,
  ball: Ball,
  maxSpeed: number,
  silent: boolean
): { hit: boolean; hitX: number; hitY: number; color: string } | null {
  if (pinball.phase !== 'PLAYING' && pinball.phase !== 'ENTERING') return null;

  for (const bumper of pinball.bumpers) {
    const dx = ball.x - bumper.x;
    const dy = ball.y - bumper.y;
    const minDist = ball.radius + bumper.radius;
    const distSq = dx * dx + dy * dy;
    if (distSq <= minDist * minDist && distSq > 0.0001) {
      const dist = Math.sqrt(distSq);
      const nx = dx / dist;
      const ny = dy / dist;

      // Push ball outside bumper
      ball.x = bumper.x + nx * (minDist + 1.5);
      ball.y = bumper.y + ny * (minDist + 1.5);

      // Reflect velocity with pinball kick boost
      const dot = ball.vx * nx + ball.vy * ny;
      let rvx = ball.vx - 2 * dot * nx;
      let rvy = ball.vy - 2 * dot * ny;
      // Add slight radial kick so ball never orbits
      rvx += nx * 160;
      rvy += ny * 160;

      const nextSpeed = Math.max(ball.speed, Math.min(maxSpeed, ball.speed * 1.1));
      const mag = Math.hypot(rvx, rvy) || 1;
      ball.speed = nextSpeed;
      ball.vx = (rvx / mag) * nextSpeed;
      ball.vy = (rvy / mag) * nextSpeed;

      bumper.hitFlash = 1;
      const scorer: 1 | 2 = ball.lastHitBy ?? (ball.vx >= 0 ? 1 : 2);
      if (scorer === 1) {
        pinball.score1 += bumper.points;
      } else {
        pinball.score2 += bumper.points;
      }

      if (!silent) {
        soundFX.playPinballBumper();
      }
      return { hit: true, hitX: ball.x, hitY: ball.y, color: bumper.color };
    }
  }
  return null;
}

export function extractPinballSnapshot(pinball: PinballModeState): PinballModeSnapshot {
  return {
    phase: pinball.phase,
    transitionProgress: pinball.transitionProgress,
    timeRemaining: pinball.timeRemaining,
    score1: pinball.score1,
    score2: pinball.score2,
    bumpers: pinball.bumpers.map((b) => ({
      x: b.x,
      y: b.y,
      radius: b.radius,
      hitFlash: b.hitFlash,
      color: b.color,
    })),
    winner: pinball.winner,
  };
}

export function applyPinballSnapshot(snap: PinballModeSnapshot): PinballModeState {
  return {
    phase: snap.phase,
    transitionProgress: snap.transitionProgress,
    phaseTimer: 0,
    timeRemaining: snap.timeRemaining,
    score1: snap.score1,
    score2: snap.score2,
    bumpers: snap.bumpers.map((b, idx) => ({
      x: b.x,
      y: b.y,
      radius: b.radius,
      points: idx === 0 ? 100 : 50,
      color: b.color,
      hitFlash: b.hitFlash,
    })),
    winner: snap.winner,
  };
}
