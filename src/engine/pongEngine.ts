import {
  Ball,
  Difficulty,
  GameConfig,
  InputState,
  Paddle,
  PinballBumper,
  PinballFlipper,
  PowerUpOrb,
  PowerUpType,
  WorldSnapshot,
  WorldState,
} from '../types/game';
import { soundFX } from '../utils/sound';

export const COURT_WIDTH = 960;
export const COURT_HEIGHT = 540;
export const COURT_PADDING = 20;
export const PADDLE_WIDTH = 14;
export const PADDLE_BASE_HEIGHT = 92;
export const PADDLE_EXPANDED_HEIGHT = 142;
export const PADDLE_OFFSET_X = 36;
export const PADDLE_SPEED = 520;
export const BALL_RADIUS = 9;
export const BALL_BASE_SPEED = 450;
export const BALL_MAX_SPEED = 980;
export const BALL_TURBO_MAX_SPEED = 1220;
export const PET_HOLD_DURATION = 1.5;

export const PINBALL_LEFT_X = 240;
export const PINBALL_RIGHT_X = 720;
export const PINBALL_HOLE_LEFT_X = 396;
export const PINBALL_HOLE_RIGHT_X = 564;
export const PINBALL_ENTER_DURATION = 1.15;
export const PINBALL_EXIT_DURATION = 0.75;
export const PINBALL_GRAVITY = 430;

const POWERUP_TYPES: PowerUpType[] = [
  'MULTI_BALL',
  'TURBO_BALL',
  'GUARDIAN_PET',
  'PINBALL_ARENA',
  'EXPAND_PADDLE',
  'SHIELD',
];

const POWERUP_LABELS: Record<PowerUpType, { label: string; color: string }> = {
  EXPAND_PADDLE: { label: 'Raquete +', color: '#10B981' },
  MULTI_BALL: { label: 'Bola Dupla!', color: '#FACC15' },
  SHIELD: { label: 'Escudo', color: '#06B6D4' },
  TURBO_BALL: { label: 'Vel. Extrema!', color: '#F97316' },
  GUARDIAN_PET: { label: 'Pet Guardião!', color: '#F472B6' },
  PINBALL_ARENA: { label: 'MODO PINBALL!', color: '#C084FC' },
};

function createFlippers(): WorldState['flippers'] {
  const len = 84;
  return {
    // Player 1 (Bottom, defends bottom hole, shoots UP -y)
    p1Left: {
      pivotX: 368,
      pivotY: 466,
      length: len,
      restAngle: 0.42,
      activeAngle: -0.58,
      currentAngle: 0.42,
      angularVelocity: 0,
      isPressed: false,
      side: 1,
    },
    p1Right: {
      pivotX: 592,
      pivotY: 466,
      length: len,
      restAngle: Math.PI - 0.42,
      activeAngle: Math.PI + 0.58,
      currentAngle: Math.PI - 0.42,
      angularVelocity: 0,
      isPressed: false,
      side: 1,
    },
    // Player 2 (Top, defends top hole, shoots DOWN +y)
    p2Left: {
      pivotX: 368,
      pivotY: 74,
      length: len,
      restAngle: -0.42,
      activeAngle: 0.58,
      currentAngle: -0.42,
      angularVelocity: 0,
      isPressed: false,
      side: 2,
    },
    p2Right: {
      pivotX: 592,
      pivotY: 74,
      length: len,
      restAngle: -(Math.PI - 0.42),
      activeAngle: -(Math.PI + 0.58),
      currentAngle: -(Math.PI - 0.42),
      angularVelocity: 0,
      isPressed: false,
      side: 2,
    },
  };
}

function createPinballBumpers(): PinballBumper[] {
  const bottomSpecs: Array<{ x: number; y: number; r: number; color: string }> = [
    { x: 342, y: 326, r: 21, color: '#C084FC' },
    { x: 618, y: 326, r: 21, color: '#C084FC' },
    { x: 480, y: 360, r: 23, color: '#06B6D4' },
    { x: 300, y: 390, r: 17, color: '#FACC15' },
    { x: 660, y: 390, r: 17, color: '#FACC15' },
  ];

  const bumpers: PinballBumper[] = [];
  let id = 1;
  for (const b of bottomSpecs) {
    bumpers.push({
      id: id++,
      x: b.x,
      y: b.y,
      radius: b.r,
      hitFlash: 0,
      color: b.color,
    });
    bumpers.push({
      id: id++,
      x: b.x,
      y: COURT_HEIGHT - b.y,
      radius: b.r,
      hitFlash: 0,
      color: b.color,
    });
  }
  return bumpers;
}

function createPaddle(x: number, side: 1 | 2): Paddle {
  return {
    x,
    y: COURT_HEIGHT / 2 - PADDLE_BASE_HEIGHT / 2,
    width: PADDLE_WIDTH,
    height: PADDLE_BASE_HEIGHT,
    baseHeight: PADDLE_BASE_HEIGHT,
    vy: 0,
    smashCharge: 100,
    smashActiveTimer: 0,
    expandTimer: 0,
    hasShield: false,
    hitFlash: 0,
    pet: {
      active: false,
      x: side === 1 ? x + PADDLE_WIDTH + 32 : x - 32,
      y: COURT_HEIGHT / 2,
      holdingBallId: null,
      holdTimer: 0,
      spitCooldown: 0,
      aimOffsetY: 0,
    },
  };
}

function createBall(id: number, dir: 1 | -1, speed = BALL_BASE_SPEED): Ball {
  const angle = Math.random() * 0.56 - 0.28;
  return {
    id,
    x: COURT_WIDTH / 2,
    y: COURT_HEIGHT / 2,
    vx: Math.cos(angle) * speed * dir,
    vy: Math.sin(angle) * speed,
    radius: BALL_RADIUS,
    speed,
    lastHitBy: null,
    isTurbo: false,
    isSmash: false,
    heldByPet: null,
    trail: [],
  };
}

function createPinballSharedBall(id: number): Ball {
  const dirY = Math.random() < 0.5 ? 1 : -1;
  const vx = (Math.random() < 0.5 ? 1 : -1) * (150 + Math.random() * 110);
  const vy = dirY * (260 + Math.random() * 70);
  return {
    id,
    x: COURT_WIDTH / 2,
    y: COURT_HEIGHT / 2,
    vx,
    vy,
    radius: BALL_RADIUS,
    speed: Math.hypot(vx, vy),
    lastHitBy: null,
    isTurbo: false,
    isSmash: false,
    heldByPet: null,
    trail: [],
  };
}

export function createInitialWorld(config: GameConfig): WorldState {
  const dir: 1 | -1 = Math.random() < 0.5 ? 1 : -1;
  return {
    p1: createPaddle(PADDLE_OFFSET_X, 1),
    p2: createPaddle(COURT_WIDTH - PADDLE_OFFSET_X - PADDLE_WIDTH, 2),
    balls: [createBall(1, dir, BALL_BASE_SPEED)],
    orbs: [],
    particles: [],
    callouts: [],
    stats: {
      score1: 0,
      score2: 0,
      lives: config.mode === 'SURVIVAL' ? 3 : 0,
      survivalPoints: 0,
      currentRally: 0,
      bestRally: 0,
      maxSpeedKmh: Math.round(BALL_BASE_SPEED * 0.18),
      smashes1: 0,
      smashes2: 0,
      powerUpsCollected: 0,
      elapsedSeconds: 0,
    },
    serveTimer: 0.65,
    serveDirection: dir,
    orbSpawnTimer: 4.5,
    hitStopTimer: 0,
    shakeTimer: 0,
    shakeIntensity: 0,
    winner: null,
    nextEntityId: 2,
    pinballPhase: 'NONE',
    pinballTransition: 0,
    pinballTimer: 0,
    pinballBumpers: [],
    flippers: createFlippers(),
  };
}

function spawnParticles(
  world: WorldState,
  x: number,
  y: number,
  color: string,
  count: number,
  speedScale = 1
): void {
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const spd = (80 + Math.random() * 220) * speedScale;
    world.particles.push({
      x,
      y,
      vx: Math.cos(angle) * spd,
      vy: Math.sin(angle) * spd,
      life: 0.35 + Math.random() * 0.25,
      maxLife: 0.6,
      size: 2.5 + Math.random() * 3.5,
      color,
    });
  }
}

function addCallout(
  world: WorldState,
  x: number,
  y: number,
  text: string,
  color: string
): void {
  world.callouts.push({
    id: world.nextEntityId++,
    x,
    y,
    text,
    color,
    life: 0.95,
    maxLife: 0.95,
  });
}

function clampPaddle(paddle: Paddle): void {
  const minY = COURT_PADDING + 4;
  const maxY = COURT_HEIGHT - COURT_PADDING - 4 - paddle.height;
  if (paddle.y < minY) {
    paddle.y = minY;
    paddle.vy = 0;
  } else if (paddle.y > maxY) {
    paddle.y = maxY;
    paddle.vy = 0;
  }
}

function predictBallYAtX(ball: Ball, targetX: number): number {
  if (Math.abs(ball.vx) < 1) return ball.y;
  const timeToReach = (targetX - ball.x) / ball.vx;
  if (timeToReach <= 0) return COURT_HEIGHT / 2;

  const minY = COURT_PADDING + ball.radius;
  const maxY = COURT_HEIGHT - COURT_PADDING - ball.radius;
  const span = maxY - minY;
  let projected = ball.y + ball.vy * timeToReach - minY;
  const period = span * 2;
  projected = ((projected % period) + period) % period;
  if (projected > span) {
    projected = period - projected;
  }
  return minY + projected;
}

function updateCpuPaddle(
  paddle: Paddle,
  balls: Ball[],
  difficulty: Difficulty,
  dt: number,
  isLeftSide = false,
  survivalLevel = 0
): void {
  let targetBall: Ball | null = null;
  let bestDist = Infinity;
  for (const b of balls) {
    if (b.heldByPet !== null) continue;
    const headingToward = isLeftSide ? b.vx < 0 : b.vx > 0;
    const dist = isLeftSide ? b.x - paddle.x : paddle.x - b.x;
    if (headingToward && dist < bestDist) {
      bestDist = dist;
      targetBall = b;
    }
  }

  let targetY = COURT_HEIGHT / 2;
  if (targetBall) {
    if (difficulty === 'CASUAL') {
      targetY = targetBall.y + Math.sin(targetBall.x * 0.025) * 26;
    } else if (difficulty === 'TACTICAL') {
      const lookahead = isLeftSide
        ? targetBall.x < COURT_WIDTH * 0.65
        : targetBall.x > COURT_WIDTH * 0.35;
      targetY = lookahead ? predictBallYAtX(targetBall, paddle.x) : targetBall.y;
    } else {
      targetY = predictBallYAtX(targetBall, paddle.x);
    }

    const closeEnough = isLeftSide
      ? targetBall.x < paddle.x + 85
      : targetBall.x > paddle.x - 85;
    if (
      closeEnough &&
      paddle.smashCharge >= 100 &&
      (difficulty === 'UNBEATABLE' || (difficulty === 'TACTICAL' && Math.random() < 0.08))
    ) {
      paddle.smashCharge = 0;
      paddle.smashActiveTimer = 0.22;
    }
  }

  const speedMult =
    difficulty === 'CASUAL'
      ? 0.62
      : difficulty === 'TACTICAL'
        ? 0.88 + Math.min(0.25, survivalLevel * 0.015)
        : 1.15;

  const maxStep = PADDLE_SPEED * speedMult * dt;
  const center = paddle.y + paddle.height / 2;
  const diff = targetY - center;
  const deadzone = difficulty === 'CASUAL' ? 14 : 5;

  if (Math.abs(diff) > deadzone) {
    const move = Math.sign(diff) * Math.min(Math.abs(diff), maxStep);
    paddle.y += move;
    paddle.vy = move / Math.max(dt, 0.001);
  } else {
    paddle.vy = 0;
  }

  clampPaddle(paddle);
}

function updatePaddleTimers(paddle: Paddle, dt: number, triggerSmash: boolean): void {
  if (paddle.hitFlash > 0) {
    paddle.hitFlash = Math.max(0, paddle.hitFlash - dt * 4.5);
  }
  if (paddle.smashActiveTimer > 0) {
    paddle.smashActiveTimer = Math.max(0, paddle.smashActiveTimer - dt);
  } else if (paddle.smashCharge < 100) {
    paddle.smashCharge = Math.min(100, paddle.smashCharge + dt * 26);
  }

  if (triggerSmash && paddle.smashCharge >= 100) {
    paddle.smashCharge = 0;
    paddle.smashActiveTimer = 0.24;
  }

  if (paddle.expandTimer > 0) {
    paddle.expandTimer = Math.max(0, paddle.expandTimer - dt);
    const targetH = paddle.expandTimer > 0 ? PADDLE_EXPANDED_HEIGHT : paddle.baseHeight;
    if (paddle.height !== targetH) {
      const diff = targetH - paddle.height;
      paddle.height = targetH;
      paddle.y -= diff / 2;
      clampPaddle(paddle);
    }
  } else if (paddle.height !== paddle.baseHeight) {
    const diff = paddle.baseHeight - paddle.height;
    paddle.height = paddle.baseHeight;
    paddle.y -= diff / 2;
    clampPaddle(paddle);
  }
}

function updateGuardianPet(
  world: WorldState,
  paddle: Paddle,
  side: 1 | 2,
  dt: number,
  attractMode: boolean
): void {
  const pet = paddle.pet;
  if (pet.spitCooldown > 0) {
    pet.spitCooldown = Math.max(0, pet.spitCooldown - dt);
  }
  if (!pet.active) return;

  pet.x = side === 1 ? paddle.x + paddle.width + 32 : paddle.x - 32;
  const targetY = paddle.y + paddle.height / 2;

  if (pet.holdingBallId === null) {
    pet.y += (targetY - pet.y) * Math.min(1, dt * 11);
    pet.aimOffsetY = 0;

    if (pet.spitCooldown <= 0) {
      for (const ball of world.balls) {
        if (ball.heldByPet !== null) continue;
        const dx = ball.x - pet.x;
        const dy = ball.y - pet.y;
        if (dx * dx + dy * dy <= 28 * 28) {
          pet.holdingBallId = ball.id;
          pet.holdTimer = PET_HOLD_DURATION;
          ball.heldByPet = side;
          ball.vx = 0;
          ball.vy = 0;
          ball.x = pet.x;
          ball.y = pet.y;
          ball.trail = [];
          spawnParticles(world, pet.x, pet.y, '#F472B6', 14, 1.0);
          if (!attractMode) {
            addCallout(world, pet.x, pet.y - 24, 'Pet 1,5s!', '#F472B6');
            soundFX.playPetCatch();
          }
          break;
        }
      }
    }
  } else {
    pet.y = targetY;
    pet.aimOffsetY = Math.max(-180, Math.min(180, paddle.vy * 0.34));
    pet.holdTimer = Math.max(0, pet.holdTimer - dt);

    const heldBall = world.balls.find((b) => b.id === pet.holdingBallId);
    if (!heldBall) {
      pet.holdingBallId = null;
      pet.active = false;
      return;
    }

    heldBall.x = pet.x;
    heldBall.y = pet.y;

    if (pet.holdTimer <= 0) {
      const dirX = side === 1 ? 1 : -1;
      const launchSpeed = Math.min(
        BALL_TURBO_MAX_SPEED,
        Math.max(840, heldBall.speed * 1.44)
      );
      const aimAngle = Math.max(-0.62, Math.min(0.62, pet.aimOffsetY / 320));

      heldBall.heldByPet = null;
      heldBall.speed = launchSpeed;
      heldBall.vx = Math.cos(aimAngle) * launchSpeed * dirX;
      heldBall.vy = Math.sin(aimAngle) * launchSpeed;
      heldBall.lastHitBy = side;
      heldBall.isTurbo = true;
      heldBall.isSmash = true;

      const kmh = Math.round(heldBall.speed * 0.18);
      world.stats.maxSpeedKmh = Math.max(world.stats.maxSpeedKmh, kmh);

      pet.holdingBallId = null;
      pet.spitCooldown = 0.5;
      pet.active = false;

      world.hitStopTimer = 0.035;
      world.shakeTimer = 0.18;
      world.shakeIntensity = 6.5;
      spawnParticles(world, pet.x, pet.y, '#F472B6', 22, 1.45);
      spawnParticles(world, pet.x, pet.y, '#FACC15', 14, 1.3);
      if (!attractMode) {
        addCallout(world, pet.x, pet.y - 24, 'DISPARO!', '#F472B6');
        soundFX.playPetSpit();
      }
    }
  }
}

function activatePinballMode(world: WorldState, attractMode: boolean): void {
  world.pinballPhase = 'ENTERING';
  world.pinballTransition = 0;
  world.pinballTimer = 0;
  world.pinballBumpers = createPinballBumpers();
  world.flippers = createFlippers();
  world.orbs = [];

  // Release any pet-held balls safely
  world.p1.pet.active = false;
  world.p1.pet.holdingBallId = null;
  world.p2.pet.active = false;
  world.p2.pet.holdingBallId = null;

  // Single centered ball paused while cabinet smoothly forms
  const centeredBall = createPinballSharedBall(world.nextEntityId++);
  world.balls = [centeredBall];

  world.shakeTimer = 0.28;
  world.shakeIntensity = 6;
  spawnParticles(world, COURT_WIDTH / 2, COURT_HEIGHT / 2, '#C084FC', 28, 1.4);

  if (!attractMode) {
    soundFX.playPinballStart();
  }
}

function updateSingleFlipper(
  flipper: PinballFlipper,
  pressed: boolean,
  dt: number,
  attractMode: boolean
): void {
  const prevPressed = flipper.isPressed;
  flipper.isPressed = pressed;
  if (pressed && !prevPressed && !attractMode) {
    soundFX.playFlipper();
  }

  const target = pressed ? flipper.activeAngle : flipper.restAngle;
  const diff = target - flipper.currentAngle;
  const maxRate = pressed ? 22 : 13;
  const step = Math.sign(diff) * Math.min(Math.abs(diff), maxRate * dt);
  flipper.angularVelocity = step / Math.max(dt, 0.001);
  flipper.currentAngle += step;
}

function collideBallWithSegment(
  ball: Ball,
  ax: number,
  ay: number,
  bx: number,
  by: number,
  thickness: number,
  restitution = 0.88
): { hit: boolean; t: number; nx: number; ny: number } {
  const abx = bx - ax;
  const aby = by - ay;
  const abLenSq = abx * abx + aby * aby;
  if (abLenSq < 0.0001) return { hit: false, t: 0, nx: 0, ny: 0 };

  const t = Math.max(
    0,
    Math.min(1, ((ball.x - ax) * abx + (ball.y - ay) * aby) / abLenSq)
  );
  const cx = ax + abx * t;
  const cy = ay + aby * t;
  const dx = ball.x - cx;
  const dy = ball.y - cy;
  const dist = Math.hypot(dx, dy);
  const minDist = ball.radius + thickness;

  if (dist < minDist) {
    const nx = dist > 0.0001 ? dx / dist : 0;
    const ny = dist > 0.0001 ? dy / dist : -1;
    ball.x = cx + nx * minDist;
    ball.y = cy + ny * minDist;

    const vn = ball.vx * nx + ball.vy * ny;
    if (vn < 0) {
      ball.vx -= (1 + restitution) * vn * nx;
      ball.vy -= (1 + restitution) * vn * ny;
    }
    return { hit: true, t, nx, ny };
  }
  return { hit: false, t: 0, nx: 0, ny: 0 };
}

function stepPinballWorld(
  world: WorldState,
  config: GameConfig,
  input: InputState,
  dt: number,
  attractMode: boolean
): { matchEnded: boolean } {
  // Phase 1: Smooth Entering Transition (music + narrowing arena)
  if (world.pinballPhase === 'ENTERING') {
    world.pinballTransition = Math.min(
      1,
      world.pinballTransition + dt / PINBALL_ENTER_DURATION
    );
    if (world.pinballTransition >= 1) {
      world.pinballPhase = 'ACTIVE';
      world.pinballTimer = 0;
      const b = world.balls[0];
      if (b) {
        b.x = COURT_WIDTH / 2;
        b.y = COURT_HEIGHT / 2;
        b.trail = [];
      }
      spawnParticles(world, COURT_WIDTH / 2, COURT_HEIGHT / 2, '#FACC15', 22, 1.35);
      addCallout(world, COURT_WIDTH / 2, COURT_HEIGHT / 2 - 28, 'DISPUTA PINBALL!', '#FACC15');
    }
    return { matchEnded: false };
  }

  // Phase 3: Smooth Exiting Transition back to Pong
  if (world.pinballPhase === 'EXITING') {
    world.pinballTransition = Math.max(
      0,
      world.pinballTransition - dt / PINBALL_EXIT_DURATION
    );
    if (world.pinballTransition <= 0) {
      world.pinballPhase = 'NONE';
      world.pinballBumpers = [];
      world.pinballTimer = 0;
      world.balls = [
        createBall(
          world.nextEntityId++,
          world.serveDirection,
          BALL_BASE_SPEED
        ),
      ];
      world.serveTimer = 0.55;
      addCallout(world, COURT_WIDTH / 2, COURT_HEIGHT / 2 - 20, 'Modo Normal!', '#06B6D4');
    }
    return { matchEnded: false };
  }

  // Phase 2: Active Pinball Dispute (1 shared ball, first hole loses!)
  world.pinballTimer += dt;

  for (const b of world.pinballBumpers) {
    if (b.hitFlash > 0) {
      b.hitFlash = Math.max(0, b.hitFlash - dt * 5);
    }
  }

  // Player 1 flippers (Bottom): Mouse Left/Right OR LB+LT / RB+RT OR A/W & D/S OR Space
  const p1LeftPress = input.p1FlipLeft || input.p1Smash;
  const p1RightPress = input.p1FlipRight || input.p1Smash;

  let p2LeftPress = input.p2FlipLeft || input.p2Smash;
  let p2RightPress = input.p2FlipRight || input.p2Smash;

  if (attractMode || config.mode === 'CPU' || config.mode === 'SURVIVAL') {
    p2LeftPress = false;
    p2RightPress = false;
    const ball = world.balls[0];
    if (ball && ball.y < 165) {
      // Pulse slightly so CPU re-cocks if ball lingers near flipper
      const reactGate =
        config.difficulty === 'UNBEATABLE'
          ? Math.floor(world.pinballTimer * 9) % 5 !== 0
          : config.difficulty === 'TACTICAL'
            ? Math.floor(world.pinballTimer * 7) % 4 !== 0
            : Math.floor(world.pinballTimer * 5) % 3 !== 0;
      if (reactGate && ball.vy < 180) {
        if (ball.x <= COURT_WIDTH / 2 + 12) {
          p2LeftPress = true;
        }
        if (ball.x >= COURT_WIDTH / 2 - 12) {
          p2RightPress = true;
        }
      }
    }
  }

  updateSingleFlipper(world.flippers.p1Left, p1LeftPress, dt, attractMode);
  updateSingleFlipper(world.flippers.p1Right, p1RightPress, dt, attractMode);
  updateSingleFlipper(world.flippers.p2Left, p2LeftPress, dt, attractMode);
  updateSingleFlipper(world.flippers.p2Right, p2RightPress, dt, attractMode);

  const SUBSTEPS = 6;
  const subDt = dt / SUBSTEPS;

  // Funnels leading onto P1 & P2 flippers
  const rails: Array<[number, number, number, number]> = [
    [PINBALL_LEFT_X, 402, 368, 466],
    [PINBALL_RIGHT_X, 402, 592, 466],
    [PINBALL_LEFT_X, 138, 368, 74],
    [PINBALL_RIGHT_X, 138, 592, 74],
  ];

  const flipperList: Array<{ key: 'p1Left' | 'p1Right' | 'p2Left' | 'p2Right'; f: PinballFlipper }> = [
    { key: 'p1Left', f: world.flippers.p1Left },
    { key: 'p1Right', f: world.flippers.p1Right },
    { key: 'p2Left', f: world.flippers.p2Left },
    { key: 'p2Right', f: world.flippers.p2Right },
  ];

  const ball = world.balls[0];
  if (!ball) {
    world.balls.push(createPinballSharedBall(world.nextEntityId++));
    return { matchEnded: false };
  }

  ball.trail.push({ x: ball.x, y: ball.y });
  if (ball.trail.length > 11) {
    ball.trail.shift();
  }

  for (let step = 0; step < SUBSTEPS; step++) {
    // Center of Gravity line is y = 270 (COURT_HEIGHT / 2):
    // Below y=270 pulls down toward P1's hole; above y=270 pulls up toward P2's hole
    if (ball.y >= COURT_HEIGHT / 2) {
      ball.vy += PINBALL_GRAVITY * subDt;
    } else {
      ball.vy -= PINBALL_GRAVITY * subDt;
    }

    ball.x += ball.vx * subDt;
    ball.y += ball.vy * subDt;

    // Side cabinet walls
    const minX = PINBALL_LEFT_X + ball.radius;
    const maxX = PINBALL_RIGHT_X - ball.radius;
    if (ball.x <= minX) {
      ball.x = minX;
      ball.vx = Math.abs(ball.vx) * 0.9;
      if (!attractMode) soundFX.playWallBounce();
    } else if (ball.x >= maxX) {
      ball.x = maxX;
      ball.vx = -Math.abs(ball.vx) * 0.9;
      if (!attractMode) soundFX.playWallBounce();
    }

    // Top & Bottom outer walls OUTSIDE the center drain holes
    const minY = COURT_PADDING + ball.radius;
    const maxY = COURT_HEIGHT - COURT_PADDING - ball.radius;
    const inHoleX = ball.x > PINBALL_HOLE_LEFT_X && ball.x < PINBALL_HOLE_RIGHT_X;

    if (!inHoleX) {
      if (ball.y <= minY) {
        ball.y = minY;
        ball.vy = Math.abs(ball.vy) * 0.85;
        if (!attractMode) soundFX.playWallBounce();
      } else if (ball.y >= maxY) {
        ball.y = maxY;
        ball.vy = -Math.abs(ball.vy) * 0.85;
        if (!attractMode) soundFX.playWallBounce();
      }
    }

    // Keep ball out of dead gutter corners behind rails
    if (ball.x < 368 && ball.y > 466) {
      ball.y = 466 - ball.radius;
      ball.vy = -Math.abs(ball.vy) * 0.6;
      ball.vx = Math.abs(ball.vx) + 120;
    } else if (ball.x > 592 && ball.y > 466) {
      ball.y = 466 - ball.radius;
      ball.vy = -Math.abs(ball.vy) * 0.6;
      ball.vx = -(Math.abs(ball.vx) + 120);
    } else if (ball.x < 368 && ball.y < 74) {
      ball.y = 74 + ball.radius;
      ball.vy = Math.abs(ball.vy) * 0.6;
      ball.vx = Math.abs(ball.vx) + 120;
    } else if (ball.x > 592 && ball.y < 74) {
      ball.y = 74 + ball.radius;
      ball.vy = Math.abs(ball.vy) * 0.6;
      ball.vx = -(Math.abs(ball.vx) + 120);
    }

    // Funnel guide rails
    for (const [ax, ay, bx, by] of rails) {
      collideBallWithSegment(ball, ax, ay, bx, by, 6, 0.84);
    }

    // Obstacles / Bumpers
    for (const bumper of world.pinballBumpers) {
      const dx = ball.x - bumper.x;
      const dy = ball.y - bumper.y;
      const dist = Math.hypot(dx, dy);
      const minDist = ball.radius + bumper.radius;
      if (dist < minDist) {
        const nx = dist > 0.0001 ? dx / dist : 0;
        const ny = dist > 0.0001 ? dy / dist : 1;
        ball.x = bumper.x + nx * minDist;
        ball.y = bumper.y + ny * minDist;

        const curSpd = Math.hypot(ball.vx, ball.vy);
        const nextSpd = Math.min(920, Math.max(460, curSpd * 1.1));
        ball.vx = nx * nextSpd;
        ball.vy = ny * nextSpd;
        ball.speed = nextSpd;

        bumper.hitFlash = 1;
        world.stats.currentRally += 1;
        world.stats.bestRally = Math.max(world.stats.bestRally, world.stats.currentRally);
        if (config.mode === 'SURVIVAL' && !attractMode) {
          world.stats.survivalPoints += 15;
        }
        const kmh = Math.round(nextSpd * 0.18);
        world.stats.maxSpeedKmh = Math.max(world.stats.maxSpeedKmh, kmh);

        spawnParticles(
          world,
          bumper.x + nx * bumper.radius,
          bumper.y + ny * bumper.radius,
          bumper.color,
          10,
          1.0
        );
        if (!attractMode) soundFX.playBumperHit();
      }
    }

    // Flippers
    for (const { key, f } of flipperList) {
      const tipX = f.pivotX + Math.cos(f.currentAngle) * f.length;
      const tipY = f.pivotY + Math.sin(f.currentAngle) * f.length;

      const isSwinging =
        (key === 'p1Left' && f.angularVelocity < -2) ||
        (key === 'p1Right' && f.angularVelocity > 2) ||
        (key === 'p2Left' && f.angularVelocity > 2) ||
        (key === 'p2Right' && f.angularVelocity < -2);

      const res = collideBallWithSegment(ball, f.pivotX, f.pivotY, tipX, tipY, 8, 0.88);
      if (res.hit) {
        ball.lastHitBy = f.side;
        if (isSwinging) {
          const power = 620 + 260 * res.t;
          if (f.side === 1) {
            // Shoot UPWARD across center gravity line y=270 toward P2
            ball.y = Math.min(ball.y, f.pivotY - 14);
            ball.vy = -power;
            const aimSpread = key === 'p1Left' ? 140 * (res.t - 0.35) : -140 * (res.t - 0.35);
            ball.vx += aimSpread;
          } else {
            // Shoot DOWNWARD across center gravity line y=270 toward P1
            ball.y = Math.max(ball.y, f.pivotY + 14);
            ball.vy = power;
            const aimSpread = key === 'p2Left' ? 140 * (res.t - 0.35) : -140 * (res.t - 0.35);
            ball.vx += aimSpread;
          }

          world.stats.currentRally += 1;
          world.stats.bestRally = Math.max(world.stats.bestRally, world.stats.currentRally);
          spawnParticles(world, ball.x, ball.y, '#FACC15', 12, 1.2);
          if (!attractMode) soundFX.playPaddleHit(world.stats.currentRally);
        }

        const spd = Math.hypot(ball.vx, ball.vy);
        if (spd > 960) {
          ball.vx = (ball.vx / spd) * 960;
          ball.vy = (ball.vy / spd) * 960;
          ball.speed = 960;
        } else {
          ball.speed = spd;
        }
        const kmh = Math.round(ball.speed * 0.18);
        world.stats.maxSpeedKmh = Math.max(world.stats.maxSpeedKmh, kmh);
      }
    }

    // Hole Drain Checks (Bottom = P1's hole, Top = P2's hole)
    const fellInP1Hole = ball.y > COURT_HEIGHT - COURT_PADDING + ball.radius;
    const fellInP2Hole = ball.y < COURT_PADDING - ball.radius;

    if (fellInP1Hole || fellInP2Hole) {
      if (!attractMode) {
        if (fellInP1Hole) {
          // Ball fell into P1's bottom hole -> P2 scores!
          if (config.mode === 'SURVIVAL') {
            world.stats.lives = Math.max(0, world.stats.lives - 1);
          }
          world.stats.score2 += 1;
          soundFX.playScore(false);
          addCallout(world, COURT_WIDTH / 2, COURT_HEIGHT - 60, 'BURACO J1! J2 +1', '#3B82F6');
          world.serveDirection = 1;
        } else {
          // Ball fell into P2's top hole -> P1 scores!
          world.stats.score1 += 1;
          if (config.mode === 'SURVIVAL') {
            world.stats.survivalPoints += 150;
          }
          soundFX.playScore(true);
          addCallout(world, COURT_WIDTH / 2, 60, 'BURACO J2! J1 +1', '#EF4444');
          world.serveDirection = -1;
        }
        world.shakeTimer = 0.28;
        world.shakeIntensity = 8;
        spawnParticles(
          world,
          ball.x,
          fellInP1Hole ? COURT_HEIGHT - COURT_PADDING : COURT_PADDING,
          fellInP1Hole ? '#3B82F6' : '#EF4444',
          26,
          1.35
        );
      }

      // Check victory immediately
      if (!attractMode) {
        if (config.mode === 'SURVIVAL' && world.stats.lives <= 0) {
          world.winner = 2;
          soundFX.playVictory();
          return { matchEnded: true };
        }
        if (config.mode !== 'SURVIVAL') {
          if (world.stats.score1 >= config.pointsToWin) {
            world.winner = 1;
            soundFX.playVictory();
            return { matchEnded: true };
          }
          if (world.stats.score2 >= config.pointsToWin) {
            world.winner = 2;
            soundFX.playVictory();
            return { matchEnded: true };
          }
        }
      }

      // Smoothly transition back to normal Pong
      world.balls = [];
      world.pinballPhase = 'EXITING';
      world.pinballTransition = 1;
      return { matchEnded: false };
    }

    // Clamp total speed
    const curSpd = Math.hypot(ball.vx, ball.vy);
    if (curSpd > 960) {
      ball.vx = (ball.vx / curSpd) * 960;
      ball.vy = (ball.vy / curSpd) * 960;
    }
    ball.speed = Math.min(960, curSpd);
  }

  return { matchEnded: false };
}

function applyPowerUp(
  world: WorldState,
  orb: PowerUpOrb,
  receiver: 1 | 2,
  _ball: Ball,
  silent: boolean
): void {
  const paddle = receiver === 1 ? world.p1 : world.p2;
  const meta = POWERUP_LABELS[orb.type];
  world.stats.powerUpsCollected += 1;

  if (orb.type === 'PINBALL_ARENA') {
    activatePinballMode(world, silent);
    addCallout(world, COURT_WIDTH / 2, COURT_HEIGHT / 2 - 36, meta.label, meta.color);
    return;
  } else if (orb.type === 'EXPAND_PADDLE') {
    paddle.expandTimer = 8.5;
    paddle.height = PADDLE_EXPANDED_HEIGHT;
    paddle.y -= (PADDLE_EXPANDED_HEIGHT - paddle.baseHeight) / 2;
    clampPaddle(paddle);
  } else if (orb.type === 'SHIELD') {
    paddle.hasShield = true;
  } else if (orb.type === 'TURBO_BALL') {
    for (const b of world.balls) {
      if (b.heldByPet !== null) continue;
      b.isTurbo = true;
      b.speed = Math.min(BALL_TURBO_MAX_SPEED, Math.max(820, b.speed * 1.46));
      const angle = Math.atan2(b.vy, b.vx);
      b.vx = Math.cos(angle) * b.speed;
      b.vy = Math.sin(angle) * b.speed;
      const kmh = Math.round(b.speed * 0.18);
      world.stats.maxSpeedKmh = Math.max(world.stats.maxSpeedKmh, kmh);
    }
    world.shakeTimer = 0.14;
    world.shakeIntensity = 5;
  } else if (orb.type === 'MULTI_BALL') {
    const sourceBalls = world.balls.filter((b) => b.heldByPet === null);
    for (const src of sourceBalls) {
      if (world.balls.length >= 4) break;
      const cloneSpeed = Math.max(BALL_BASE_SPEED, src.speed * 0.96);
      const clone = createBall(world.nextEntityId++, src.vx >= 0 ? 1 : -1, cloneSpeed);
      clone.x = src.x;
      clone.y = src.y;
      clone.vx = src.vx;
      clone.vy = -src.vy + (Math.random() * 140 - 70);
      const mag = Math.hypot(clone.vx, clone.vy) || 1;
      clone.vx = (clone.vx / mag) * cloneSpeed;
      clone.vy = (clone.vy / mag) * cloneSpeed;
      clone.lastHitBy = receiver;
      clone.isTurbo = src.isTurbo;
      world.balls.push(clone);
    }
  } else if (orb.type === 'GUARDIAN_PET') {
    paddle.pet.active = true;
    paddle.pet.holdingBallId = null;
    paddle.pet.holdTimer = 0;
    paddle.pet.spitCooldown = 0;
    paddle.pet.y = paddle.y + paddle.height / 2;
  }

  spawnParticles(world, orb.x, orb.y, meta.color, 18, 1.15);
  addCallout(world, orb.x, orb.y - 14, meta.label, meta.color);
  if (!silent) {
    soundFX.playPowerUp();
  }
}

export function stepWorld(
  world: WorldState,
  config: GameConfig,
  input: InputState,
  dtRaw: number,
  attractMode = false
): { matchEnded: boolean } {
  const dt = Math.min(dtRaw, 0.033);

  world.particles = world.particles.filter((p) => {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= 0.96;
    p.vy *= 0.96;
    p.life -= dt;
    return p.life > 0;
  });

  world.callouts = world.callouts.filter((c) => {
    c.y -= 28 * dt;
    c.life -= dt;
    return c.life > 0;
  });

  if (world.shakeTimer > 0) {
    world.shakeTimer = Math.max(0, world.shakeTimer - dt);
  }

  if (world.hitStopTimer > 0) {
    world.hitStopTimer = Math.max(0, world.hitStopTimer - dt);
    return { matchEnded: false };
  }

  if (!attractMode) {
    world.stats.elapsedSeconds += dt;
  }

  // If Pinball Arena power-up is active or transitioning, run Pinball physics loop
  if (world.pinballPhase !== 'NONE') {
    return stepPinballWorld(world, config, input, dt, attractMode);
  }

  // Update P1 Paddle
  if (attractMode) {
    updateCpuPaddle(world.p1, world.balls, 'TACTICAL', dt, true);
    updatePaddleTimers(world.p1, dt, false);
  } else {
    if (config.mouseControlP1 && input.pointerY !== null) {
      const targetTop = input.pointerY - world.p1.height / 2;
      const prevY = world.p1.y;
      const diff = targetTop - prevY;
      const maxMove = PADDLE_SPEED * 1.65 * dt;
      world.p1.y += Math.sign(diff) * Math.min(Math.abs(diff), maxMove);
      world.p1.vy = (world.p1.y - prevY) / Math.max(dt, 0.001);
    } else {
      let dir1 = 0;
      if (input.p1Up) dir1 -= 1;
      if (input.p1Down) dir1 += 1;
      world.p1.vy = dir1 * PADDLE_SPEED;
      world.p1.y += world.p1.vy * dt;
    }
    clampPaddle(world.p1);
    updatePaddleTimers(world.p1, dt, input.p1Smash);
  }

  // Update P2 Paddle
  if (attractMode || config.mode === 'CPU' || config.mode === 'SURVIVAL') {
    const cpuDiff: Difficulty =
      config.mode === 'SURVIVAL' ? 'TACTICAL' : attractMode ? 'TACTICAL' : config.difficulty;
    updateCpuPaddle(
      world.p2,
      world.balls,
      cpuDiff,
      dt,
      false,
      world.stats.currentRally
    );
    updatePaddleTimers(world.p2, dt, false);
  } else {
    let dir2 = 0;
    if (input.p2Up) dir2 -= 1;
    if (input.p2Down) dir2 += 1;
    world.p2.vy = dir2 * PADDLE_SPEED;
    world.p2.y += world.p2.vy * dt;
    clampPaddle(world.p2);
    updatePaddleTimers(world.p2, dt, input.p2Smash);
  }

  if (world.serveTimer > 0) {
    world.serveTimer = Math.max(0, world.serveTimer - dt);
    return { matchEnded: false };
  }

  updateGuardianPet(world, world.p1, 1, dt, attractMode);
  updateGuardianPet(world, world.p2, 2, dt, attractMode);

  if (!attractMode && config.powerUpsEnabled && world.orbs.length < 2) {
    world.orbSpawnTimer -= dt;
    if (world.orbSpawnTimer <= 0) {
      const type = POWERUP_TYPES[Math.floor(Math.random() * POWERUP_TYPES.length)];
      world.orbs.push({
        id: world.nextEntityId++,
        type,
        x: COURT_WIDTH * 0.34 + Math.random() * (COURT_WIDTH * 0.32),
        y: COURT_PADDING + 70 + Math.random() * (COURT_HEIGHT - COURT_PADDING * 2 - 140),
        radius: 17,
        pulsePhase: 0,
        ttl: 12,
      });
      world.orbSpawnTimer = 5.5 + Math.random() * 3.5;
    }
  }

  world.orbs = world.orbs.filter((orb) => {
    orb.pulsePhase += dt * 4;
    orb.ttl -= dt;
    return orb.ttl > 0;
  });

  const SUBSTEPS = 4;
  const subDt = dt / SUBSTEPS;
  const ballsToRemove = new Set<number>();

  for (const ball of world.balls) {
    if (ball.heldByPet !== null) {
      continue;
    }

    ball.trail.push({ x: ball.x, y: ball.y });
    if (ball.trail.length > (ball.isTurbo ? 14 : 10)) {
      ball.trail.shift();
    }

    for (let step = 0; step < SUBSTEPS; step++) {
      ball.x += ball.vx * subDt;
      ball.y += ball.vy * subDt;

      const minY = COURT_PADDING + ball.radius;
      const maxY = COURT_HEIGHT - COURT_PADDING - ball.radius;
      if (ball.y <= minY) {
        ball.y = minY;
        ball.vy = Math.abs(ball.vy);
        spawnParticles(world, ball.x, minY, '#06B6D4', 6, 0.65);
        if (!attractMode) soundFX.playWallBounce();
      } else if (ball.y >= maxY) {
        ball.y = maxY;
        ball.vy = -Math.abs(ball.vy);
        spawnParticles(world, ball.x, maxY, '#06B6D4', 6, 0.65);
        if (!attractMode) soundFX.playWallBounce();
      }

      if (!attractMode && config.powerUpsEnabled) {
        for (let i = world.orbs.length - 1; i >= 0; i--) {
          const orb = world.orbs[i];
          const dx = ball.x - orb.x;
          const dy = ball.y - orb.y;
          const hitDist = ball.radius + orb.radius;
          if (dx * dx + dy * dy <= hitDist * hitDist) {
            const receiver: 1 | 2 = ball.lastHitBy ?? (ball.vx > 0 ? 1 : 2);
            applyPowerUp(world, orb, receiver, ball, attractMode);
            if (world.pinballPhase !== 'NONE') {
              return { matchEnded: false };
            }
            world.orbs.splice(i, 1);
          }
        }
      }

      if (
        ball.vx < 0 &&
        ball.x - ball.radius <= world.p1.x + world.p1.width &&
        ball.x + ball.radius >= world.p1.x &&
        ball.y + ball.radius >= world.p1.y &&
        ball.y - ball.radius <= world.p1.y + world.p1.height
      ) {
        ball.x = world.p1.x + world.p1.width + ball.radius;
        const hitNorm =
          (ball.y - (world.p1.y + world.p1.height / 2)) / (world.p1.height / 2);
        const clampedNorm = Math.max(-1, Math.min(1, hitNorm));
        const bounceAngle = clampedNorm * (Math.PI * 0.3);

        const isSmash = world.p1.smashActiveTimer > 0;
        const maxCap = ball.isTurbo ? BALL_TURBO_MAX_SPEED : BALL_MAX_SPEED;
        const speedBoost = isSmash ? 1.32 : 1.045;
        ball.speed = Math.min(maxCap, ball.speed * speedBoost);

        const spinVy = world.p1.vy * 0.18;
        ball.vx = Math.cos(bounceAngle) * ball.speed;
        ball.vy = Math.sin(bounceAngle) * ball.speed + spinVy;
        const mag = Math.hypot(ball.vx, ball.vy);
        ball.vx = (ball.vx / mag) * ball.speed;
        ball.vy = (ball.vy / mag) * ball.speed;

        ball.lastHitBy = 1;
        ball.isSmash = isSmash;
        world.p1.hitFlash = 1;
        world.p1.smashCharge = Math.min(100, world.p1.smashCharge + 28);

        world.stats.currentRally += 1;
        world.stats.bestRally = Math.max(world.stats.bestRally, world.stats.currentRally);
        if (config.mode === 'SURVIVAL' && !attractMode) {
          world.stats.survivalPoints += isSmash ? 25 : 10;
        }
        const kmh = Math.round(ball.speed * 0.18);
        world.stats.maxSpeedKmh = Math.max(world.stats.maxSpeedKmh, kmh);

        if (isSmash) {
          world.stats.smashes1 += 1;
          world.hitStopTimer = 0.042;
          world.shakeTimer = 0.16;
          world.shakeIntensity = 6;
          spawnParticles(world, ball.x, ball.y, '#FACC15', 22, 1.45);
          if (!attractMode) {
            addCallout(world, ball.x + 28, ball.y - 18, 'SMASH!', '#FACC15');
            soundFX.playSmashHit();
          }
        } else {
          spawnParticles(world, ball.x, ball.y, '#EF4444', 10, 0.9);
          if (!attractMode) soundFX.playPaddleHit(world.stats.currentRally);
        }
      }

      if (
        ball.vx > 0 &&
        ball.x + ball.radius >= world.p2.x &&
        ball.x - ball.radius <= world.p2.x + world.p2.width &&
        ball.y + ball.radius >= world.p2.y &&
        ball.y - ball.radius <= world.p2.y + world.p2.height
      ) {
        ball.x = world.p2.x - ball.radius;
        const hitNorm =
          (ball.y - (world.p2.y + world.p2.height / 2)) / (world.p2.height / 2);
        const clampedNorm = Math.max(-1, Math.min(1, hitNorm));
        const bounceAngle = clampedNorm * (Math.PI * 0.3);

        const isSmash = world.p2.smashActiveTimer > 0;
        const maxCap = ball.isTurbo ? BALL_TURBO_MAX_SPEED : BALL_MAX_SPEED;
        const speedBoost = isSmash ? 1.32 : 1.045;
        ball.speed = Math.min(maxCap, ball.speed * speedBoost);

        const spinVy = world.p2.vy * 0.18;
        ball.vx = -Math.cos(bounceAngle) * ball.speed;
        ball.vy = Math.sin(bounceAngle) * ball.speed + spinVy;
        const mag = Math.hypot(ball.vx, ball.vy);
        ball.vx = (ball.vx / mag) * ball.speed;
        ball.vy = (ball.vy / mag) * ball.speed;

        ball.lastHitBy = 2;
        ball.isSmash = isSmash;
        world.p2.hitFlash = 1;
        world.p2.smashCharge = Math.min(100, world.p2.smashCharge + 28);

        world.stats.currentRally += 1;
        world.stats.bestRally = Math.max(world.stats.bestRally, world.stats.currentRally);
        const kmh = Math.round(ball.speed * 0.18);
        world.stats.maxSpeedKmh = Math.max(world.stats.maxSpeedKmh, kmh);

        if (isSmash) {
          world.stats.smashes2 += 1;
          world.hitStopTimer = 0.042;
          world.shakeTimer = 0.16;
          world.shakeIntensity = 6;
          spawnParticles(world, ball.x, ball.y, '#FACC15', 22, 1.45);
          if (!attractMode) {
            addCallout(world, ball.x - 28, ball.y - 18, 'SMASH!', '#FACC15');
            soundFX.playSmashHit();
          }
        } else {
          spawnParticles(world, ball.x, ball.y, '#3B82F6', 10, 0.9);
          if (!attractMode) soundFX.playPaddleHit(world.stats.currentRally);
        }
      }

      if (ball.x - ball.radius <= COURT_PADDING + 8 && ball.vx < 0 && world.p1.hasShield) {
        world.p1.hasShield = false;
        ball.x = COURT_PADDING + 10 + ball.radius;
        ball.vx = Math.abs(ball.vx);
        spawnParticles(world, ball.x, ball.y, '#06B6D4', 18, 1.1);
        addCallout(world, ball.x + 36, ball.y, 'Escudo!', '#06B6D4');
        if (!attractMode) soundFX.playShieldSave();
      }

      if (
        ball.x + ball.radius >= COURT_WIDTH - COURT_PADDING - 8 &&
        ball.vx > 0 &&
        world.p2.hasShield
      ) {
        world.p2.hasShield = false;
        ball.x = COURT_WIDTH - COURT_PADDING - 10 - ball.radius;
        ball.vx = -Math.abs(ball.vx);
        spawnParticles(world, ball.x, ball.y, '#06B6D4', 18, 1.1);
        addCallout(world, ball.x - 36, ball.y, 'Escudo!', '#06B6D4');
        if (!attractMode) soundFX.playShieldSave();
      }

      if (ball.x < COURT_PADDING - ball.radius) {
        ballsToRemove.add(ball.id);
        if (!attractMode) {
          if (config.mode === 'SURVIVAL') {
            world.stats.lives = Math.max(0, world.stats.lives - 1);
            world.stats.score2 += 1;
          } else {
            world.stats.score2 += 1;
          }
          soundFX.playScore(false);
          world.shakeTimer = 0.22;
          world.shakeIntensity = 7;
        }
        world.serveDirection = 1;
        break;
      } else if (ball.x > COURT_WIDTH - COURT_PADDING + ball.radius) {
        ballsToRemove.add(ball.id);
        if (!attractMode) {
          world.stats.score1 += 1;
          if (config.mode === 'SURVIVAL') {
            world.stats.survivalPoints += 100;
            addCallout(world, COURT_WIDTH / 2, COURT_HEIGHT / 2 - 30, '+100 Ponto!', '#10B981');
          }
          soundFX.playScore(true);
          world.shakeTimer = 0.22;
          world.shakeIntensity = 7;
        }
        world.serveDirection = -1;
        break;
      }
    }
  }

  if (ballsToRemove.size > 0) {
    world.balls = world.balls.filter((b) => !ballsToRemove.has(b.id));
  }

  if (!attractMode) {
    if (config.mode === 'SURVIVAL' && world.stats.lives <= 0) {
      world.winner = 2;
      soundFX.playVictory();
      return { matchEnded: true };
    }
    if (config.mode !== 'SURVIVAL') {
      if (world.stats.score1 >= config.pointsToWin) {
        world.winner = 1;
        soundFX.playVictory();
        return { matchEnded: true };
      }
      if (world.stats.score2 >= config.pointsToWin) {
        world.winner = 2;
        soundFX.playVictory();
        return { matchEnded: true };
      }
    }
  }

  if (world.balls.length === 0) {
    world.stats.currentRally = 0;
    world.serveTimer = attractMode ? 0.2 : 0.65;
    world.balls.push(createBall(world.nextEntityId++, world.serveDirection, BALL_BASE_SPEED));
  }

  return { matchEnded: false };
}

export function extractWorldSnapshot(world: WorldState): WorldSnapshot {
  return {
    p1: {
      y: world.p1.y,
      height: world.p1.height,
      smashCharge: world.p1.smashCharge,
      smashActiveTimer: world.p1.smashActiveTimer,
      hasShield: world.p1.hasShield,
      hitFlash: world.p1.hitFlash,
      pet: { ...world.p1.pet },
    },
    p2: {
      y: world.p2.y,
      height: world.p2.height,
      smashCharge: world.p2.smashCharge,
      smashActiveTimer: world.p2.smashActiveTimer,
      hasShield: world.p2.hasShield,
      hitFlash: world.p2.hitFlash,
      pet: { ...world.p2.pet },
    },
    balls: world.balls.map((b) => ({
      id: b.id,
      x: b.x,
      y: b.y,
      vx: b.vx,
      vy: b.vy,
      isTurbo: b.isTurbo,
      isSmash: b.isSmash,
      heldByPet: b.heldByPet,
    })),
    orbs: world.orbs.map((o) => ({
      id: o.id,
      type: o.type,
      x: o.x,
      y: o.y,
      pulsePhase: o.pulsePhase,
    })),
    callouts: world.callouts.map((c) => ({ ...c })),
    stats: { ...world.stats },
    serveTimer: world.serveTimer,
    serveDirection: world.serveDirection,
    shakeTimer: world.shakeTimer,
    shakeIntensity: world.shakeIntensity,
    winner: world.winner,
    pinballPhase: world.pinballPhase,
    pinballTransition: world.pinballTransition,
    pinballTimer: world.pinballTimer,
    pinballBumpers: world.pinballBumpers.map((b) => ({ ...b })),
    flipperAngles: {
      p1Left: world.flippers.p1Left.currentAngle,
      p1Right: world.flippers.p1Right.currentAngle,
      p2Left: world.flippers.p2Left.currentAngle,
      p2Right: world.flippers.p2Right.currentAngle,
    },
  };
}

export function applyWorldSnapshot(world: WorldState, snap: WorldSnapshot): void {
  world.p1.y = snap.p1.y;
  world.p1.height = snap.p1.height;
  world.p1.smashCharge = snap.p1.smashCharge;
  world.p1.smashActiveTimer = snap.p1.smashActiveTimer;
  world.p1.hasShield = snap.p1.hasShield;
  world.p1.hitFlash = snap.p1.hitFlash;
  world.p1.pet = { ...snap.p1.pet };

  world.p2.y = snap.p2.y;
  world.p2.height = snap.p2.height;
  world.p2.smashCharge = snap.p2.smashCharge;
  world.p2.smashActiveTimer = snap.p2.smashActiveTimer;
  world.p2.hasShield = snap.p2.hasShield;
  world.p2.hitFlash = snap.p2.hitFlash;
  world.p2.pet = { ...snap.p2.pet };

  const prevTrails = new Map<number, Array<{ x: number; y: number }>>();
  for (const b of world.balls) {
    prevTrails.set(b.id, b.trail);
  }

  world.balls = snap.balls.map((sb) => {
    const trail = prevTrails.get(sb.id) ?? [];
    if (sb.heldByPet === null) {
      trail.push({ x: sb.x, y: sb.y });
      if (trail.length > (sb.isTurbo ? 14 : 10)) {
        trail.shift();
      }
    } else {
      trail.length = 0;
    }
    return {
      id: sb.id,
      x: sb.x,
      y: sb.y,
      vx: sb.vx,
      vy: sb.vy,
      radius: BALL_RADIUS,
      speed: Math.hypot(sb.vx, sb.vy),
      lastHitBy: null,
      isTurbo: sb.isTurbo,
      isSmash: sb.isSmash,
      heldByPet: sb.heldByPet,
      trail,
    };
  });

  world.orbs = snap.orbs.map((o) => ({
    id: o.id,
    type: o.type,
    x: o.x,
    y: o.y,
    radius: 17,
    pulsePhase: o.pulsePhase,
    ttl: 10,
  }));

  world.callouts = snap.callouts;
  world.stats = { ...snap.stats };
  world.serveTimer = snap.serveTimer;
  world.serveDirection = snap.serveDirection;
  world.shakeTimer = snap.shakeTimer;
  world.shakeIntensity = snap.shakeIntensity;
  world.winner = snap.winner;

  world.pinballPhase = snap.pinballPhase;
  world.pinballTransition = snap.pinballTransition;
  world.pinballTimer = snap.pinballTimer;
  world.pinballBumpers = snap.pinballBumpers;
  world.flippers.p1Left.currentAngle = snap.flipperAngles.p1Left;
  world.flippers.p1Right.currentAngle = snap.flipperAngles.p1Right;
  world.flippers.p2Left.currentAngle = snap.flipperAngles.p2Left;
  world.flippers.p2Right.currentAngle = snap.flipperAngles.p2Right;
}
