import {
  Ball,
  GameConfig,
  InputState,
  PinballBumper,
  PinballDiamondObstacle,
  PinballFlipper,
  PinballFunnelRail,
  PinballModeSnapshot,
  PinballModeState,
  PinballTriangleObstacle,
} from '../types/game';
import { soundFX } from '../utils/sound';

const PINBALL_COURT_WIDTH = 960;
const PINBALL_COURT_HEIGHT = 540;
const PINBALL_COURT_PADDING = 20;
export const PINBALL_CENTER_X = PINBALL_COURT_WIDTH / 2; // 480
const PINBALL_RAIL_X1 = PINBALL_COURT_PADDING + 56; // 76
const PINBALL_RAIL_X2 = PINBALL_COURT_WIDTH - PINBALL_COURT_PADDING - 56; // 884
const PINBALL_HOLE_TOP_Y = 148;
const PINBALL_HOLE_BOTTOM_Y = 392;
const FLIPPER_LENGTH = 88;
const FLIPPER_UP_SPEED = 20;
const FLIPPER_DOWN_SPEED = 10.5;
const PINBALL_GOAL_LIMIT = 3;
export const PINBALL_MAX_SPEED = 1000; // 1000 * 0.18 = 180 km/h
export const PINBALL_GRAVITY = 430; // px/s² pulling toward active side's drain

function createFlipper(side: 1 | 2, slot: 'TOP' | 'BOTTOM'): PinballFlipper {
  const pivotX = side === 1 ? PINBALL_RAIL_X1 : PINBALL_RAIL_X2;
  const pivotY = slot === 'TOP' ? PINBALL_HOLE_TOP_Y : PINBALL_HOLE_BOTTOM_Y;

  let restAngle: number;
  let activeAngle: number;

  if (side === 1) {
    if (slot === 'TOP') {
      restAngle = Math.PI * 0.655;
      activeAngle = Math.PI * 0.16;
    } else {
      restAngle = -Math.PI * 0.655;
      activeAngle = -Math.PI * 0.16;
    }
  } else {
    if (slot === 'TOP') {
      restAngle = Math.PI * 0.345;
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

function createBumpers(): PinballBumper[] {
  return [
    { id: 1, x: 304, y: 148, radius: 23, color: '#F43F5E', hitFlash: 0 },
    { id: 2, x: 304, y: 392, radius: 23, color: '#F43F5E', hitFlash: 0 },
    { id: 3, x: 656, y: 148, radius: 23, color: '#3B82F6', hitFlash: 0 },
    { id: 4, x: 656, y: 392, radius: 23, color: '#3B82F6', hitFlash: 0 },
  ];
}

function createTriangles(): PinballTriangleObstacle[] {
  return [
    // Left Top & Bottom neon slingshots
    {
      id: 1,
      points: [
        { x: 186, y: 124 },
        { x: 238, y: 162 },
        { x: 186, y: 196 },
      ],
      color: '#EC4899',
      kickFaceEdge: 1,
      hitFlash: 0,
    },
    {
      id: 2,
      points: [
        { x: 186, y: 416 },
        { x: 238, y: 378 },
        { x: 186, y: 344 },
      ],
      color: '#EC4899',
      kickFaceEdge: 1,
      hitFlash: 0,
    },
    // Right Top & Bottom neon slingshots
    {
      id: 3,
      points: [
        { x: 774, y: 124 },
        { x: 722, y: 162 },
        { x: 774, y: 196 },
      ],
      color: '#38BDF8',
      kickFaceEdge: 1,
      hitFlash: 0,
    },
    {
      id: 4,
      points: [
        { x: 774, y: 416 },
        { x: 722, y: 378 },
        { x: 774, y: 344 },
      ],
      color: '#38BDF8',
      kickFaceEdge: 1,
      hitFlash: 0,
    },
  ];
}

function createDiamonds(): PinballDiamondObstacle[] {
  return [
    // Center ridge splitters (deflect high/low shots downward into either gravity zone)
    { id: 1, x: 480, y: 126, rx: 18, ry: 28, color: '#A855F7', hitFlash: 0 },
    { id: 2, x: 480, y: 414, rx: 18, ry: 28, color: '#A855F7', hitFlash: 0 },
    // Mid-lane geometric deflectors
    { id: 3, x: 388, y: 270, rx: 16, ry: 24, color: '#22D3EE', hitFlash: 0 },
    { id: 4, x: 572, y: 270, rx: 16, ry: 24, color: '#22D3EE', hitFlash: 0 },
  ];
}

function createFunnels(): PinballFunnelRail[] {
  return [
    // Angled corner funnel guides channel rolling balls downward toward the flippers & holes
    { x1: 76, y1: 126, x2: 184, y2: 20, thickness: 8, color: '#C084FC', hitFlash: 0 },
    { x1: 76, y1: 414, x2: 184, y2: 520, thickness: 8, color: '#C084FC', hitFlash: 0 },
    { x1: 884, y1: 126, x2: 776, y2: 20, thickness: 8, color: '#38BDF8', hitFlash: 0 },
    { x1: 884, y1: 414, x2: 776, y2: 520, thickness: 8, color: '#38BDF8', hitFlash: 0 },
  ];
}

export function createPinballModeState(): PinballModeState {
  return {
    phase: 'ENTERING',
    transitionProgress: 0,
    phaseTimer: 0,
    timeRemaining: 24,
    suddenDeath: false,
    score1: 0,
    score2: 0,
    railX1: PINBALL_RAIL_X1,
    railX2: PINBALL_RAIL_X2,
    holeTopY: PINBALL_HOLE_TOP_Y,
    holeBottomY: PINBALL_HOLE_BOTTOM_Y,
    ballSide: null,
    gravityFlipTimer: 0,
    gravityFlipDir: 1,
    gravityFlipY: PINBALL_COURT_HEIGHT / 2,
    flipCooldown: 0,
    bumpers: createBumpers(),
    triangles: createTriangles(),
    diamonds: createDiamonds(),
    funnels: createFunnels(),
    flippers: [
      createFlipper(1, 'TOP'),
      createFlipper(1, 'BOTTOM'),
      createFlipper(2, 'TOP'),
      createFlipper(2, 'BOTTOM'),
    ],
    winner: null,
  };
}

export function applyPinballGravityAndFlip(
  pinball: PinballModeState,
  ball: Ball,
  dt: number,
  attractMode: boolean
): { flipped: boolean; toRight: boolean } | null {
  if (pinball.phase !== 'PLAYING' && pinball.phase !== 'ENTERING') return null;

  // Apply horizontal gravity based on which side of the arena the ball is on
  const gravDir: -1 | 1 = ball.x < PINBALL_CENTER_X ? -1 : 1;
  ball.vx += gravDir * PINBALL_GRAVITY * dt;

  // Subtle playfield friction so energy stays controlled
  const drag = Math.exp(-0.08 * dt);
  ball.vx *= drag;
  ball.vy *= drag;

  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed > PINBALL_MAX_SPEED) {
    const scale = PINBALL_MAX_SPEED / speed;
    ball.vx *= scale;
    ball.vy *= scale;
    ball.speed = PINBALL_MAX_SPEED;
  } else {
    ball.speed = speed;
  }

  const curSide: 1 | 2 = ball.x < PINBALL_CENTER_X ? 1 : 2;
  if (pinball.ballSide === null) {
    pinball.ballSide = curSide;
    return null;
  }

  if (pinball.ballSide !== curSide) {
    pinball.ballSide = curSide;
    if (pinball.flipCooldown <= 0) {
      const toRight = curSide === 2;
      pinball.gravityFlipTimer = 0.55;
      pinball.gravityFlipDir = toRight ? 1 : -1;
      pinball.gravityFlipY = ball.y;
      pinball.flipCooldown = 0.16;
      if (!attractMode) {
        soundFX.playPinballGravityFlip(toRight);
      }
      return { flipped: true, toRight };
    }
  }

  return null;
}

export function stepPinballMode(
  pinball: PinballModeState,
  config: GameConfig,
  input: InputState,
  balls: Ball[],
  dt: number,
  attractMode: boolean
): { completed: boolean; winner: 1 | 2 | null } {
  // Decay visual flashes & gravity-flip pulse
  if (pinball.gravityFlipTimer > 0) {
    pinball.gravityFlipTimer = Math.max(0, pinball.gravityFlipTimer - dt);
  }
  if (pinball.flipCooldown > 0) {
    pinball.flipCooldown = Math.max(0, pinball.flipCooldown - dt);
  }
  for (const b of pinball.bumpers) {
    if (b.hitFlash > 0) b.hitFlash = Math.max(0, b.hitFlash - dt * 4.5);
  }
  for (const tr of pinball.triangles) {
    if (tr.hitFlash > 0) tr.hitFlash = Math.max(0, tr.hitFlash - dt * 4.5);
  }
  for (const dm of pinball.diamonds) {
    if (dm.hitFlash > 0) dm.hitFlash = Math.max(0, dm.hitFlash - dt * 4.5);
  }
  for (const fn of pinball.funnels) {
    if (fn.hitFlash > 0) fn.hitFlash = Math.max(0, fn.hitFlash - dt * 4.5);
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
    const threatLeft = balls.find((b) => b.x < pinball.railX1 + 115 && b.vx < 0);
    p1TopPressed = Boolean(threatLeft && threatLeft.y < 285);
    p1BotPressed = Boolean(threatLeft && threatLeft.y >= 255);
  }

  let p2TopPressed = false;
  let p2BotPressed = false;

  if (attractMode || config.mode === 'CPU' || config.mode === 'SURVIVAL') {
    const cpuDiff =
      config.mode === 'SURVIVAL' ? 'TACTICAL' : attractMode ? 'TACTICAL' : config.difficulty;
    const triggerDist =
      cpuDiff === 'UNBEATABLE' ? 124 : cpuDiff === 'TACTICAL' ? 108 : 90;
    const threatRight = balls.find(
      (b) => b.x > pinball.railX2 - triggerDist && b.vx > 0
    );
    if (threatRight) {
      if (threatRight.y <= 284) p2TopPressed = true;
      if (threatRight.y >= 256) p2BotPressed = true;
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

function collideBallWithSegment(
  ball: Ball,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  thickness: number,
  restitution: number
): { hitX: number; hitY: number } | null {
  const sx = x2 - x1;
  const sy = y2 - y1;
  const lenSq = sx * sx + sy * sy || 1;
  const t = Math.max(0, Math.min(1, ((ball.x - x1) * sx + (ball.y - y1) * sy) / lenSq));
  const cx = x1 + sx * t;
  const cy = y1 + sy * t;
  const dx = ball.x - cx;
  const dy = ball.y - cy;
  const minDist = ball.radius + thickness * 0.5;
  const distSq = dx * dx + dy * dy;

  if (distSq > minDist * minDist) return null;

  const dist = Math.sqrt(distSq);
  let nx: number;
  let ny: number;
  if (dist > 0.0001) {
    nx = dx / dist;
    ny = dy / dist;
  } else {
    const len = Math.sqrt(lenSq);
    nx = -sy / len;
    ny = sx / len;
  }

  ball.x = cx + nx * (minDist + 1.2);
  ball.y = cy + ny * (minDist + 1.2);

  const dot = ball.vx * nx + ball.vy * ny;
  if (dot < 0) {
    ball.vx -= (1 + restitution) * dot * nx;
    ball.vy -= (1 + restitution) * dot * ny;
    ball.speed = Math.hypot(ball.vx, ball.vy);
  }
  return { hitX: cx, hitY: cy };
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
    ball.vx -= 1.74 * dot * nx;
    ball.vy -= 1.74 * dot * ny;
    ball.speed = Math.hypot(ball.vx, ball.vy);
    if (!silent) soundFX.playWallBounce();
  }
  return true;
}

function collideBallWithConvexPolygon(
  ball: Ball,
  pts: Array<{ x: number; y: number }>,
  minSpeedOut: number,
  boostMult: number,
  maxCap: number,
  kickEdgeIdx?: number
): { hitX: number; hitY: number; edgeIdx: number } | null {
  let bestDistSq = Infinity;
  let bestCx = ball.x;
  let bestCy = ball.y;
  let bestEdge = 0;

  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    const sx = b.x - a.x;
    const sy = b.y - a.y;
    const lenSq = sx * sx + sy * sy || 1;
    const t = Math.max(0, Math.min(1, ((ball.x - a.x) * sx + (ball.y - a.y) * sy) / lenSq));
    const cx = a.x + sx * t;
    const cy = a.y + sy * t;
    const d2 = (ball.x - cx) ** 2 + (ball.y - cy) ** 2;
    if (d2 < bestDistSq) {
      bestDistSq = d2;
      bestCx = cx;
      bestCy = cy;
      bestEdge = i;
    }
  }

  if (bestDistSq > ball.radius * ball.radius) return null;

  const dist = Math.sqrt(bestDistSq);
  let nx: number;
  let ny: number;
  if (dist > 0.0001) {
    nx = (ball.x - bestCx) / dist;
    ny = (ball.y - bestCy) / dist;
  } else {
    const a = pts[bestEdge];
    const b = pts[(bestEdge + 1) % pts.length];
    const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    nx = -(b.y - a.y) / len;
    ny = (b.x - a.x) / len;
  }

  ball.x = bestCx + nx * (ball.radius + 1.5);
  ball.y = bestCy + ny * (ball.radius + 1.5);

  const dot = ball.vx * nx + ball.vy * ny;
  let rvx = ball.vx;
  let rvy = ball.vy;
  if (dot < 0) {
    rvx -= 2 * dot * nx;
    rvy -= 2 * dot * ny;
  }

  const isKickEdge = kickEdgeIdx !== undefined && bestEdge === kickEdgeIdx;
  const edgeBoost = isKickEdge ? boostMult : 0.88;
  const floorSpeed = isKickEdge ? minSpeedOut : Math.min(minSpeedOut, 240);
  const currentSpd = Math.hypot(rvx, rvy);
  const targetSpd = Math.min(maxCap, Math.max(floorSpeed, currentSpd * edgeBoost));
  const mag = currentSpd || 1;

  ball.vx = (rvx / mag) * targetSpd;
  ball.vy = (rvy / mag) * targetSpd;
  ball.speed = targetSpd;

  return { hitX: bestCx, hitY: bestCy, edgeIdx: bestEdge };
}

export function collideBallWithPinballTable(
  pinball: PinballModeState,
  ball: Ball,
  maxSpeed: number,
  silent: boolean
): {
  hit: boolean;
  hitX: number;
  hitY: number;
  color: string;
  kind: 'BUMPER' | 'SHAPE' | 'FLIPPER' | 'RAIL';
} | null {
  if (pinball.phase !== 'PLAYING' && pinball.phase !== 'ENTERING') return null;

  const maxCap = Math.min(maxSpeed, PINBALL_MAX_SPEED);

  // 1. Angled Corner Funnel Rails (channel rolling balls downward to flippers & holes)
  for (const funnel of pinball.funnels) {
    const res = collideBallWithSegment(
      ball,
      funnel.x1,
      funnel.y1,
      funnel.x2,
      funnel.y2,
      funnel.thickness,
      0.76
    );
    if (res) {
      if (ball.speed < 200) {
        const inwardX = res.hitX < PINBALL_CENTER_X ? 1 : -1;
        const inwardY = res.hitY < PINBALL_COURT_HEIGHT / 2 ? 1 : -1;
        ball.vx += inwardX * 55;
        ball.vy += inwardY * 85;
        ball.speed = Math.min(maxCap, Math.hypot(ball.vx, ball.vy));
      }
      funnel.hitFlash = 1;
      if (!silent) soundFX.playWallBounce();
      return { hit: true, hitX: res.hitX, hitY: res.hitY, color: funnel.color, kind: 'RAIL' };
    }
  }

  // 2. Solid vertical side rails flanking the central holes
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

  // 3. Pinball Catapult Flippers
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
      const nx = dist > 0.0001 ? dx / dist : flipper.side === 1 ? 1 : -1;
      const ny = dist > 0.0001 ? dy / dist : 0;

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

      if (isSwingingInward || flipper.active) {
        // Strong catapult toward opponent's half so ball clears the gravity hill!
        const forwardX = flipper.side === 1 ? 1 : -1;
        outVx += forwardX * (320 + 220 * t);
        const catapultFloor = 720 + 200 * t;
        const nextSpeed = Math.min(
          maxCap,
          Math.max(catapultFloor, Math.hypot(outVx, outVy) * (isSwingingInward ? 1.18 : 1.06))
        );
        const mag = Math.hypot(outVx, outVy) || 1;
        ball.speed = nextSpeed;
        ball.vx = (outVx / mag) * nextSpeed;
        ball.vy = (outVy / mag) * nextSpeed;
      } else {
        const nextSpeed = Math.min(maxCap, Math.max(360, Math.hypot(outVx, outVy) * 0.85));
        const mag = Math.hypot(outVx, outVy) || 1;
        ball.speed = nextSpeed;
        ball.vx = (outVx / mag) * nextSpeed;
        ball.vy = (outVy / mag) * nextSpeed;
      }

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

  // 4. Round Pop Bumpers (gentle radial pop bounce)
  for (const bumper of pinball.bumpers) {
    const dx = ball.x - bumper.x;
    const dy = ball.y - bumper.y;
    const minDist = ball.radius + bumper.radius;
    const distSq = dx * dx + dy * dy;
    if (distSq <= minDist * minDist && distSq > 0.0001) {
      const dist = Math.sqrt(distSq);
      const nx = dx / dist;
      const ny = dy / dist;

      ball.x = bumper.x + nx * (minDist + 1.5);
      ball.y = bumper.y + ny * (minDist + 1.5);

      const dot = ball.vx * nx + ball.vy * ny;
      let rvx = ball.vx - 2 * dot * nx;
      let rvy = ball.vy - 2 * dot * ny;
      rvx += nx * 55;
      rvy += ny * 55;

      const nextSpeed = Math.min(maxCap, Math.max(300, Math.hypot(rvx, rvy) * 0.9));
      const mag = Math.hypot(rvx, rvy) || 1;
      ball.vx = (rvx / mag) * nextSpeed;
      ball.vy = (rvy / mag) * nextSpeed;
      ball.speed = nextSpeed;
      bumper.hitFlash = 1;

      if (!silent) soundFX.playPinballBumper();
      return { hit: true, hitX: ball.x, hitY: ball.y, color: bumper.color, kind: 'BUMPER' };
    }
  }

  // 5. Triangular Slingshot Obstacles
  for (const tri of pinball.triangles) {
    const hit = collideBallWithConvexPolygon(
      ball,
      tri.points,
      340,
      0.95,
      maxCap,
      tri.kickFaceEdge
    );
    if (hit) {
      tri.hitFlash = 1;
      if (!silent) soundFX.playPinballBumper();
      return { hit: true, hitX: hit.hitX, hitY: hit.hitY, color: tri.color, kind: 'SHAPE' };
    }
  }

  // 6. Diamond Geometric Deflectors
  for (const dm of pinball.diamonds) {
    const pts = [
      { x: dm.x, y: dm.y - dm.ry },
      { x: dm.x + dm.rx, y: dm.y },
      { x: dm.x, y: dm.y + dm.ry },
      { x: dm.x - dm.rx, y: dm.y },
    ];
    const hit = collideBallWithConvexPolygon(ball, pts, 260, 0.88, maxCap);
    if (hit) {
      // Ensure ball never lingers vertically near center ridge diamonds
      if (Math.abs(ball.vx) < 90) {
        const pushDir = ball.x < dm.x ? -1 : 1;
        ball.vx += pushDir * 85;
        const mag = Math.hypot(ball.vx, ball.vy) || 1;
        ball.speed = Math.min(maxCap, mag);
        ball.vx = (ball.vx / mag) * ball.speed;
        ball.vy = (ball.vy / mag) * ball.speed;
      }
      dm.hitFlash = 1;
      if (!silent) soundFX.playPinballBumper();
      return { hit: true, hitX: hit.hitX, hitY: hit.hitY, color: dm.color, kind: 'SHAPE' };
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
    ballSide: pinball.ballSide,
    gravityFlipTimer: pinball.gravityFlipTimer,
    gravityFlipDir: pinball.gravityFlipDir,
    gravityFlipY: pinball.gravityFlipY,
    bumpersFlash: pinball.bumpers.map((b) => b.hitFlash),
    trianglesFlash: pinball.triangles.map((t) => t.hitFlash),
    diamondsFlash: pinball.diamonds.map((d) => d.hitFlash),
    funnelsFlash: pinball.funnels.map((f) => f.hitFlash),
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
  base.ballSide = snap.ballSide;
  base.gravityFlipTimer = snap.gravityFlipTimer;
  base.gravityFlipDir = snap.gravityFlipDir;
  base.gravityFlipY = snap.gravityFlipY;
  base.winner = snap.winner;

  snap.bumpersFlash.forEach((f, i) => {
    if (base.bumpers[i]) base.bumpers[i].hitFlash = f;
  });
  snap.trianglesFlash.forEach((f, i) => {
    if (base.triangles[i]) base.triangles[i].hitFlash = f;
  });
  snap.diamondsFlash.forEach((f, i) => {
    if (base.diamonds[i]) base.diamonds[i].hitFlash = f;
  });
  snap.funnelsFlash.forEach((f, i) => {
    if (base.funnels[i]) base.funnels[i].hitFlash = f;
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
