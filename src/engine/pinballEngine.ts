import {
  Ball,
  GameConfig,
  InputState,
  PinballFlipper,
  PinballMeteor,
  PinballModeSnapshot,
  PinballModeState,
} from '../types/game';
import { soundFX } from '../utils/sound';

const PINBALL_COURT_WIDTH = 960;
const PINBALL_COURT_HEIGHT = 540;
const PINBALL_COURT_PADDING = 20;
const PINBALL_RAIL_X1 = PINBALL_COURT_PADDING + 56; // 76
const PINBALL_RAIL_X2 = PINBALL_COURT_WIDTH - PINBALL_COURT_PADDING - 56; // 884
const PINBALL_HOLE_TOP_Y = 148;
const PINBALL_HOLE_BOTTOM_Y = 392;
const FLIPPER_LENGTH = 88;
const FLIPPER_UP_SPEED = 20;
const FLIPPER_DOWN_SPEED = 10.5;
const PINBALL_GOAL_LIMIT = 3;
export const PINBALL_MAX_SPEED = 1000; // 1000 * 0.18 = 180 km/h

const METEOR_TEMPLATES: Array<{
  homeX: number;
  homeY: number;
  radius: number;
  points: number;
  color: string;
  angularVel: number;
  shape: number[];
  craters: Array<{ ox: number; oy: number; r: number }>;
}> = [
  {
    // Top-left large irregular meteor with 2 craters (matches concept sketch)
    homeX: 332,
    homeY: 162,
    radius: 44,
    points: 100,
    color: '#94A3B8',
    angularVel: 0.18,
    shape: [1.06, 0.91, 1.13, 0.85, 1.03, 1.14, 0.89, 0.99, 1.08],
    craters: [
      { ox: -0.27, oy: -0.22, r: 0.28 },
      { ox: 0.22, oy: 0.21, r: 0.23 },
    ],
  },
  {
    // Top-right medium irregular meteor
    homeX: 618,
    homeY: 170,
    radius: 34,
    points: 75,
    color: '#CBD5E1',
    angularVel: -0.22,
    shape: [1.11, 0.88, 1.02, 1.18, 0.93, 0.84, 1.07, 1.05, 0.9],
    craters: [
      { ox: -0.2, oy: 0.04, r: 0.27 },
      { ox: 0.31, oy: -0.18, r: 0.16 },
    ],
  },
  {
    // Bottom-center large meteor with 2 craters
    homeX: 486,
    homeY: 386,
    radius: 46,
    points: 100,
    color: '#94A3B8',
    angularVel: 0.14,
    shape: [1.09, 0.93, 1.14, 0.89, 1.05, 0.86, 1.11, 1.01, 0.88, 1.12],
    craters: [
      { ox: -0.28, oy: -0.1, r: 0.23 },
      { ox: 0.26, oy: 0.22, r: 0.21 },
    ],
  },
];

function createFlipper(side: 1 | 2, slot: 'TOP' | 'BOTTOM'): PinballFlipper {
  const pivotX = side === 1 ? PINBALL_RAIL_X1 : PINBALL_RAIL_X2;
  const pivotY = slot === 'TOP' ? PINBALL_HOLE_TOP_Y : PINBALL_HOLE_BOTTOM_Y;

  let restAngle: number;
  let activeAngle: number;

  if (side === 1) {
    if (slot === 'TOP') {
      restAngle = Math.PI * 0.655; // ~118 deg (wide ~88px center hole, tip inside court)
      activeAngle = Math.PI * 0.16;
    } else {
      restAngle = -Math.PI * 0.655;
      activeAngle = -Math.PI * 0.16;
    }
  } else {
    if (slot === 'TOP') {
      restAngle = Math.PI * 0.345; // ~62 deg
      activeAngle = Math.PI * 0.84;
    } else {
      restAngle = -Math.PI * 0.345;
      activeAngle = -Math.PI * 0.84;
    }
  }

  return {
    side,
    slot,
    pivotX,
    pivotY,
    length: FLIPPER_LENGTH,
    restAngle,
    activeAngle,
    angle: restAngle,
    angularVel: 0,
    active: false,
    pulseTimer: 0,
    flash: 0,
  };
}

function createMeteors(): PinballMeteor[] {
  return METEOR_TEMPLATES.map((tpl, index) => ({
    id: index + 1,
    x: tpl.homeX,
    y: tpl.homeY,
    homeX: tpl.homeX,
    homeY: tpl.homeY,
    vx: 0,
    vy: 0,
    radius: tpl.radius,
    angle: index * 0.9,
    angularVel: tpl.angularVel,
    points: tpl.points,
    color: tpl.color,
    hitFlash: 0,
    shape: [...tpl.shape],
    craters: tpl.craters.map((c) => ({ ...c })),
  }));
}

export function createPinballModeState(): PinballModeState {
  return {
    phase: 'ENTERING',
    transitionProgress: 0,
    phaseTimer: 0,
    timeRemaining: 22,
    suddenDeath: false,
    score1: 0,
    score2: 0,
    railX1: PINBALL_RAIL_X1,
    railX2: PINBALL_RAIL_X2,
    holeTopY: PINBALL_HOLE_TOP_Y,
    holeBottomY: PINBALL_HOLE_BOTTOM_Y,
    meteors: createMeteors(),
    flippers: [
      createFlipper(1, 'TOP'),
      createFlipper(1, 'BOTTOM'),
      createFlipper(2, 'TOP'),
      createFlipper(2, 'BOTTOM'),
    ],
    winner: null,
  };
}

function sampleMeteorRadiusAtAngle(meteor: PinballMeteor, worldAngle: number): number {
  const n = meteor.shape.length;
  let rel = (worldAngle - meteor.angle) % (Math.PI * 2);
  if (rel < 0) rel += Math.PI * 2;
  const fIdx = (rel / (Math.PI * 2)) * n;
  const i0 = Math.floor(fIdx) % n;
  const i1 = (i0 + 1) % n;
  const frac = fIdx - Math.floor(fIdx);
  const mult = meteor.shape[i0] * (1 - frac) + meteor.shape[i1] * frac;
  return meteor.radius * mult;
}

export function stepPinballMode(
  pinball: PinballModeState,
  config: GameConfig,
  input: InputState,
  balls: Ball[],
  dt: number,
  attractMode: boolean
): { completed: boolean; winner: 1 | 2 | null } {
  // Update zero-gravity meteors (float, tumble, gently return toward home zone)
  for (const m of pinball.meteors) {
    if (m.hitFlash > 0) {
      m.hitFlash = Math.max(0, m.hitFlash - dt * 4.2);
    }

    const springK = 1.45;
    m.vx += (m.homeX - m.x) * springK * dt;
    m.vy += (m.homeY - m.y) * springK * dt;

    const linearDrag = Math.exp(-1.05 * dt);
    m.vx *= linearDrag;
    m.vy *= linearDrag;

    m.x += m.vx * dt;
    m.y += m.vy * dt;

    // Gentle ambient space tumble
    const targetSpin = m.id === 2 ? -0.2 : 0.16;
    m.angularVel += (targetSpin - m.angularVel) * Math.min(1, dt * 0.65);
    m.angle += m.angularVel * dt;

    // Keep meteors inside central space zone away from side flippers
    const minX = pinball.railX1 + 145 + m.radius;
    const maxX = pinball.railX2 - 145 - m.radius;
    const minY = PINBALL_COURT_PADDING + 26 + m.radius;
    const maxY = PINBALL_COURT_HEIGHT - PINBALL_COURT_PADDING - 26 - m.radius;
    if (m.x < minX) {
      m.x = minX;
      m.vx = Math.abs(m.vx) * 0.6;
    } else if (m.x > maxX) {
      m.x = maxX;
      m.vx = -Math.abs(m.vx) * 0.6;
    }
    if (m.y < minY) {
      m.y = minY;
      m.vy = Math.abs(m.vy) * 0.6;
    } else if (m.y > maxY) {
      m.y = maxY;
      m.vy = -Math.abs(m.vy) * 0.6;
    }
  }

  // Soft zero-G repulsion between meteors so they never overlap
  for (let i = 0; i < pinball.meteors.length; i++) {
    for (let j = i + 1; j < pinball.meteors.length; j++) {
      const a = pinball.meteors[i];
      const b = pinball.meteors[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const minDist = a.radius + b.radius + 22;
      const distSq = dx * dx + dy * dy;
      if (distSq < minDist * minDist && distSq > 0.001) {
        const dist = Math.sqrt(distSq);
        const nx = dx / dist;
        const ny = dy / dist;
        const overlap = minDist - dist;
        a.x -= nx * overlap * 0.5;
        a.y -= ny * overlap * 0.5;
        b.x += nx * overlap * 0.5;
        b.y += ny * overlap * 0.5;
        a.vx -= nx * 24 * dt;
        a.vy -= ny * 24 * dt;
        b.vx += nx * 24 * dt;
        b.vy += ny * 24 * dt;
      }
    }
  }

  // Flipper controls for P1 and P2/CPU
  const p1TopFlip = pinball.flippers.find((f) => f.side === 1 && f.slot === 'TOP')!;
  const p1BotFlip = pinball.flippers.find((f) => f.side === 1 && f.slot === 'BOTTOM')!;
  const p2TopFlip = pinball.flippers.find((f) => f.side === 2 && f.slot === 'TOP')!;
  const p2BotFlip = pinball.flippers.find((f) => f.side === 2 && f.slot === 'BOTTOM')!;

  if (input.p1Smash) {
    p1TopFlip.pulseTimer = 0.2;
    p1BotFlip.pulseTimer = 0.2;
  }

  let p1TopPressed = input.p1Up || p1TopFlip.pulseTimer > 0;
  let p1BotPressed = input.p1Down || p1BotFlip.pulseTimer > 0;

  if (attractMode) {
    const threatLeft = balls.find((b) => b.x < pinball.railX1 + 110 && b.vx < 0);
    p1TopPressed = Boolean(threatLeft && threatLeft.y < 285);
    p1BotPressed = Boolean(threatLeft && threatLeft.y >= 255);
  }

  let p2TopPressed = false;
  let p2BotPressed = false;

  if (attractMode || config.mode === 'CPU' || config.mode === 'SURVIVAL') {
    const cpuDiff =
      config.mode === 'SURVIVAL' ? 'TACTICAL' : attractMode ? 'TACTICAL' : config.difficulty;
    const triggerDist =
      cpuDiff === 'UNBEATABLE' ? 120 : cpuDiff === 'TACTICAL' ? 105 : 88;
    const threatRight = balls.find(
      (b) => b.x > pinball.railX2 - triggerDist && b.vx > 0
    );
    if (threatRight) {
      if (threatRight.y <= 282) p2TopPressed = true;
      if (threatRight.y >= 258) p2BotPressed = true;
    }
  } else {
    if (input.p2Smash) {
      p2TopFlip.pulseTimer = 0.2;
      p2BotFlip.pulseTimer = 0.2;
    }
    p2TopPressed = input.p2Up || p2TopFlip.pulseTimer > 0;
    p2BotPressed = input.p2Down || p2BotFlip.pulseTimer > 0;
  }

  const desiredActive = new Map<PinballFlipper, boolean>([
    [p1TopFlip, p1TopPressed],
    [p1BotFlip, p1BotPressed],
    [p2TopFlip, p2TopPressed],
    [p2BotFlip, p2BotPressed],
  ]);

  for (const flipper of pinball.flippers) {
    if (flipper.pulseTimer > 0) {
      flipper.pulseTimer = Math.max(0, flipper.pulseTimer - dt);
    }
    if (flipper.flash > 0) {
      flipper.flash = Math.max(0, flipper.flash - dt * 5);
    }

    const wasActive = flipper.active;
    flipper.active = desiredActive.get(flipper) ?? false;
    if (flipper.active && !wasActive && !attractMode) {
      soundFX.playPinballFlipper();
    }

    const prevAngle = flipper.angle;
    const target = flipper.active ? flipper.activeAngle : flipper.restAngle;
    const speed = flipper.active ? FLIPPER_UP_SPEED : FLIPPER_DOWN_SPEED;
    const diff = target - flipper.angle;
    const step = Math.sign(diff) * Math.min(Math.abs(diff), speed * dt);
    flipper.angle += step;
    flipper.angularVel = (flipper.angle - prevAngle) / Math.max(dt, 0.001);
  }

  if (pinball.phase === 'ENTERING') {
    pinball.phaseTimer += dt;
    pinball.transitionProgress = Math.min(1, pinball.phaseTimer / 0.75);
    if (pinball.phaseTimer >= 0.75) {
      pinball.phase = 'PLAYING';
      pinball.phaseTimer = 0;
      pinball.transitionProgress = 1;
    }
    return { completed: false, winner: null };
  }

  if (pinball.phase === 'RESULT') {
    pinball.phaseTimer += dt;
    if (pinball.phaseTimer >= 1.55) {
      pinball.phase = 'EXITING';
      pinball.phaseTimer = 0;
    }
    return { completed: false, winner: pinball.winner };
  }

  if (pinball.phase === 'EXITING') {
    pinball.phaseTimer += dt;
    pinball.transitionProgress = Math.max(0, 1 - pinball.phaseTimer / 0.5);
    if (pinball.phaseTimer >= 0.5) {
      return { completed: true, winner: pinball.winner };
    }
    return { completed: false, winner: pinball.winner };
  }

  // PLAYING phase: check hole goal limit or timer
  if (pinball.score1 >= PINBALL_GOAL_LIMIT || pinball.score2 >= PINBALL_GOAL_LIMIT) {
    pinball.winner = pinball.score1 > pinball.score2 ? 1 : 2;
    pinball.phase = 'RESULT';
    pinball.phaseTimer = 0;
    return { completed: false, winner: pinball.winner };
  }

  if (!pinball.suddenDeath) {
    pinball.timeRemaining = Math.max(0, pinball.timeRemaining - dt);
    if (pinball.timeRemaining <= 0) {
      if (pinball.score1 !== pinball.score2) {
        pinball.winner = pinball.score1 > pinball.score2 ? 1 : 2;
        pinball.phase = 'RESULT';
        pinball.phaseTimer = 0;
      } else {
        pinball.suddenDeath = true;
      }
    }
  } else if (pinball.score1 !== pinball.score2) {
    pinball.winner = pinball.score1 > pinball.score2 ? 1 : 2;
    pinball.phase = 'RESULT';
    pinball.phaseTimer = 0;
  }

  return { completed: false, winner: pinball.winner };
}

function collideBallWithSideRailRect(
  ball: Ball,
  rx: number,
  ry: number,
  rw: number,
  rh: number,
  silent: boolean
): boolean {
  const closestX = Math.max(rx, Math.min(ball.x, rx + rw));
  const closestY = Math.max(ry, Math.min(ball.y, ry + rh));
  const dx = ball.x - closestX;
  const dy = ball.y - closestY;
  const distSq = dx * dx + dy * dy;

  if (distSq > ball.radius * ball.radius) return false;

  const dist = Math.sqrt(distSq);
  const nx = dist > 0.0001 ? dx / dist : ball.x < rx + rw / 2 ? -1 : 1;
  const ny = dist > 0.0001 ? dy / dist : 0;

  ball.x = closestX + nx * (ball.radius + 0.8);
  ball.y = closestY + ny * (ball.radius + 0.8);

  const dot = ball.vx * nx + ball.vy * ny;
  if (dot < 0) {
    ball.vx -= 2 * dot * nx;
    ball.vy -= 2 * dot * ny;
    // Slight inward kick if bouncing near the hole corner so balls funnel smoothly
    const mag = Math.hypot(ball.vx, ball.vy) || 1;
    ball.vx = (ball.vx / mag) * ball.speed;
    ball.vy = (ball.vy / mag) * ball.speed;
    if (!silent) soundFX.playWallBounce();
  }
  return true;
}

export function collideBallWithPinballTable(
  pinball: PinballModeState,
  ball: Ball,
  maxSpeed: number,
  silent: boolean
): { hit: boolean; hitX: number; hitY: number; color: string; kind: 'METEOR' | 'FLIPPER' | 'RAIL' } | null {
  if (pinball.phase !== 'PLAYING' && pinball.phase !== 'ENTERING') return null;

  // 1. Collide with the 4 solid side rails flanking the central holes
  const railHalfW = 5;
  const topRailH = pinball.holeTopY - PINBALL_COURT_PADDING;
  const botRailH = PINBALL_COURT_HEIGHT - PINBALL_COURT_PADDING - pinball.holeBottomY;

  const rails: Array<[number, number, number, number]> = [
    [pinball.railX1 - railHalfW, PINBALL_COURT_PADDING, railHalfW * 2, topRailH],
    [pinball.railX1 - railHalfW, pinball.holeBottomY, railHalfW * 2, botRailH],
    [pinball.railX2 - railHalfW, PINBALL_COURT_PADDING, railHalfW * 2, topRailH],
    [pinball.railX2 - railHalfW, pinball.holeBottomY, railHalfW * 2, botRailH],
  ];

  for (const [rx, ry, rw, rh] of rails) {
    if (collideBallWithSideRailRect(ball, rx, ry, rw, rh, silent)) {
      return { hit: true, hitX: ball.x, hitY: ball.y, color: '#94A3B8', kind: 'RAIL' };
    }
  }

  // 2. Collide with the 4 Pinball Flippers (catapult paddles!)
  for (const flipper of pinball.flippers) {
    const tipX = flipper.pivotX + Math.cos(flipper.angle) * flipper.length;
    const tipY = flipper.pivotY + Math.sin(flipper.angle) * flipper.length;
    const sx = tipX - flipper.pivotX;
    const sy = tipY - flipper.pivotY;
    const lenSq = sx * sx + sy * sy || 1;

    const t = Math.max(
      0,
      Math.min(1, ((ball.x - flipper.pivotX) * sx + (ball.y - flipper.pivotY) * sy) / lenSq)
    );
    const closestX = flipper.pivotX + sx * t;
    const closestY = flipper.pivotY + sy * t;
    const dx = ball.x - closestX;
    const dy = ball.y - closestY;
    const bladeRadius = 7.5 - 2.5 * t;
    const minDist = ball.radius + bladeRadius;
    const distSq = dx * dx + dy * dy;

    if (distSq <= minDist * minDist) {
      const dist = Math.sqrt(distSq);
      let nx: number;
      let ny: number;
      if (dist > 0.0001) {
        nx = dx / dist;
        ny = dy / dist;
      } else {
        nx = flipper.side === 1 ? 1 : -1;
        ny = 0;
      }

      ball.x = closestX + nx * (minDist + 1.5);
      ball.y = closestY + ny * (minDist + 1.5);

      const rDist = t * flipper.length;
      const fVx = -Math.sin(flipper.angle) * flipper.angularVel * rDist;
      const fVy = Math.cos(flipper.angle) * flipper.angularVel * rDist;

      const relVx = ball.vx - fVx;
      const relVy = ball.vy - fVy;
      const dot = relVx * nx + relVy * ny;

      let outVx = ball.vx;
      let outVy = ball.vy;
      if (dot < 0) {
        outVx -= 2 * dot * nx;
        outVy -= 2 * dot * ny;
      }
      outVx += fVx * 0.72;
      outVy += fVy * 0.72;

      const isSwingingInward =
        (flipper.side === 1 &&
          ((flipper.slot === 'TOP' && flipper.angularVel < -1.5) ||
            (flipper.slot === 'BOTTOM' && flipper.angularVel > 1.5))) ||
        (flipper.side === 2 &&
          ((flipper.slot === 'TOP' && flipper.angularVel > 1.5) ||
            (flipper.slot === 'BOTTOM' && flipper.angularVel < -1.5)));

      const maxCap = Math.min(maxSpeed, PINBALL_MAX_SPEED);
      if (isSwingingInward || flipper.active) {
        // Catapult the ball forward toward opponent's arena (capped at 180 km/h)
        const forwardX = flipper.side === 1 ? 1 : -1;
        outVx += forwardX * (260 + 200 * t);
        const catapultFloor = 640 + 210 * t;
        const nextSpeed = Math.min(
          maxCap,
          Math.max(catapultFloor, ball.speed * (isSwingingInward ? 1.16 : 1.05))
        );
        const mag = Math.hypot(outVx, outVy) || 1;
        ball.speed = nextSpeed;
        ball.vx = (outVx / mag) * nextSpeed;
        ball.vy = (outVy / mag) * nextSpeed;
      } else {
        const nextSpeed = Math.min(maxCap, Math.max(430, ball.speed * 0.98));
        const mag = Math.hypot(outVx, outVy) || 1;
        ball.speed = nextSpeed;
        ball.vx = (outVx / mag) * nextSpeed;
        ball.vy = (outVy / mag) * nextSpeed;
      }

      // Guarantee ball doesn't get trapped behind a flipper moving horizontally at near-zero vx
      if (Math.abs(ball.vx) < 150) {
        ball.vx = (flipper.side === 1 ? 1 : -1) * 260;
        const mag = Math.hypot(ball.vx, ball.vy) || 1;
        ball.vx = (ball.vx / mag) * ball.speed;
        ball.vy = (ball.vy / mag) * ball.speed;
      }

      ball.lastHitBy = flipper.side;
      flipper.flash = 1;
      if (!silent) {
        soundFX.playPinballFlipper();
      }
      return {
        hit: true,
        hitX: closestX,
        hitY: closestY,
        color: flipper.side === 1 ? '#EF4444' : '#3B82F6',
        kind: 'FLIPPER',
      };
    }
  }

  // 3. Collide with the 3 Zero-Gravity Meteors
  for (const meteor of pinball.meteors) {
    const dx = ball.x - meteor.x;
    const dy = ball.y - meteor.y;
    const impactAngle = Math.atan2(dy, dx);
    const localRockRadius = sampleMeteorRadiusAtAngle(meteor, impactAngle);
    const minDist = ball.radius + localRockRadius;
    const distSq = dx * dx + dy * dy;

    if (distSq <= minDist * minDist && distSq > 0.0001) {
      const dist = Math.sqrt(distSq);
      const nx = dx / dist;
      const ny = dy / dist;

      // Push ball outside rock silhouette
      ball.x = meteor.x + nx * (minDist + 1.5);
      ball.y = meteor.y + ny * (minDist + 1.5);

      const dot = ball.vx * nx + ball.vy * ny;
      let rvx = ball.vx - 2 * dot * nx;
      let rvy = ball.vy - 2 * dot * ny;
      rvx += nx * 115;
      rvy += ny * 115;

      const maxCap = Math.min(maxSpeed, PINBALL_MAX_SPEED);
      const nextSpeed = Math.max(460, Math.min(maxCap, ball.speed * 1.06));
      const mag = Math.hypot(rvx, rvy) || 1;
      ball.speed = nextSpeed;
      ball.vx = (rvx / mag) * nextSpeed;
      ball.vy = (rvy / mag) * nextSpeed;

      // Zero-gravity recoil impulse & torque on the meteor!
      const massFactor = 44 / meteor.radius;
      meteor.vx += -nx * 145 * massFactor;
      meteor.vy += -ny * 145 * massFactor;
      const torque = (nx * ball.vy - ny * ball.vx) * 0.0042 * massFactor;
      meteor.angularVel = Math.max(-3.6, Math.min(3.6, meteor.angularVel + torque));
      meteor.hitFlash = 1;

      if (!silent) {
        soundFX.playPinballBumper();
      }
      return {
        hit: true,
        hitX: ball.x,
        hitY: ball.y,
        color: '#FACC15',
        kind: 'METEOR',
      };
    }
  }

  return null;
}

export function extractPinballSnapshot(pinball: PinballModeState): PinballModeSnapshot {
  return {
    phase: pinball.phase,
    transitionProgress: pinball.transitionProgress,
    timeRemaining: pinball.timeRemaining,
    suddenDeath: pinball.suddenDeath,
    score1: pinball.score1,
    score2: pinball.score2,
    meteors: pinball.meteors.map((m) => ({
      x: m.x,
      y: m.y,
      radius: m.radius,
      angle: m.angle,
      hitFlash: m.hitFlash,
      color: m.color,
    })),
    flippers: pinball.flippers.map((f) => ({
      angle: f.angle,
      active: f.active,
      flash: f.flash,
    })),
    winner: pinball.winner,
  };
}

export function applyPinballSnapshot(snap: PinballModeSnapshot): PinballModeState {
  const base = createPinballModeState();
  base.phase = snap.phase;
  base.transitionProgress = snap.transitionProgress;
  base.timeRemaining = snap.timeRemaining;
  base.suddenDeath = snap.suddenDeath;
  base.score1 = snap.score1;
  base.score2 = snap.score2;
  base.winner = snap.winner;
  snap.meteors.forEach((m, i) => {
    if (base.meteors[i]) {
      base.meteors[i].x = m.x;
      base.meteors[i].y = m.y;
      base.meteors[i].radius = m.radius;
      base.meteors[i].angle = m.angle;
      base.meteors[i].hitFlash = m.hitFlash;
      base.meteors[i].color = m.color;
    }
  });
  snap.flippers.forEach((f, i) => {
    if (base.flippers[i]) {
      base.flippers[i].angle = f.angle;
      base.flippers[i].active = f.active;
      base.flippers[i].flash = f.flash;
    }
  });
  return base;
}
