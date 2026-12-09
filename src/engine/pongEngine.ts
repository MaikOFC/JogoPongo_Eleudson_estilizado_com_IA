import {
  Ball,
  Difficulty,
  GameConfig,
  InputState,
  Paddle,
  PowerUpOrb,
  PowerUpType,
  SpecialTestMode,
  WorldSnapshot,
  WorldState,
} from '../types/game';
import { soundFX } from '../utils/sound';
import {
  applyTetrisSnapshot,
  createTetrisDuelState,
  extractTetrisSnapshot,
  stepTetrisDuel,
} from './tetrisEngine';
import {
  applyPinballGravityAndFlip,
  applyPinballSnapshot,
  collideBallWithPinballTable,
  createPinballModeState,
  extractPinballSnapshot,
  PINBALL_CENTER_X,
  PINBALL_MAX_SPEED,
  stepPinballMode,
} from './pinballEngine';
import {
  applyPacManSnapshot,
  createPacManDuelState,
  extractPacManSnapshot,
  stepPacManDuel,
} from './pacmanEngine';

export const COURT_WIDTH = 960;
export const COURT_HEIGHT = 540;
export const COURT_PADDING = 20;
export const PADDLE_WIDTH = 14;
export const PADDLE_BASE_HEIGHT = 92;
export const PADDLE_EXPANDED_HEIGHT = 142;
export const PADDLE_OFFSET_X = 36;
export const PADDLE_SPEED = 760;
const CPU_BASE_PADDLE_SPEED = 520;
export const BALL_RADIUS = 9;
export const BALL_BASE_SPEED = 450;
export const BALL_MAX_SPEED = 1400;
export const BALL_TURBO_MAX_SPEED = 2000;
export const PET_HOLD_DURATION = 1.5;

const POWERUP_TYPES: PowerUpType[] = [
  'MULTI_BALL',
  'TURBO_BALL',
  'GUARDIAN_PET',
  'FROG_PET',
  'WALL_PET',
  'EXPAND_PADDLE',
  'SHIELD',
  'TETRIS_DUEL',
  'PINBALL_MODE',
  'PACMAN_DUEL',
];

const MODE_SHIFT_TYPES: PowerUpType[] = ['TETRIS_DUEL', 'PINBALL_MODE', 'PACMAN_DUEL'];

const POWERUP_LABELS: Record<PowerUpType, { label: string; color: string }> = {
  EXPAND_PADDLE: { label: 'Raquete +', color: '#10B981' },
  MULTI_BALL: { label: 'Bola Dupla!', color: '#FACC15' },
  SHIELD: { label: 'Escudo', color: '#06B6D4' },
  TURBO_BALL: { label: 'Vel. Extrema!', color: '#F97316' },
  GUARDIAN_PET: { label: 'Pet Guardião!', color: '#F472B6' },
  FROG_PET: { label: 'Pet Sapinho!', color: '#4ADE80' },
  WALL_PET: { label: 'Parede de Tijolos!', color: '#EA580C' },
  TETRIS_DUEL: { label: 'Modo Tetris!', color: '#C084FC' },
  PINBALL_MODE: { label: 'Modo Pinball!', color: '#F8FAFC' },
  PACMAN_DUEL: { label: 'Duelo Pac-Man!', color: '#FACC15' },
};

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
      kind: 'CLASSIC',
      x: side === 1 ? x + PADDLE_WIDTH + 32 : x - 32,
      y: COURT_HEIGHT / 2,
      holdingBallId: null,
      holdTimer: 0,
      spitCooldown: 0,
      aimOffsetY: 0,
    },
  };
}

function createBall(
  id: number,
  dir: 1 | -1,
  speed = BALL_BASE_SPEED,
  angledForPinball = false
): Ball {
  const angle = angledForPinball
    ? (Math.random() < 0.5 ? 1 : -1) * (0.4 + Math.random() * 0.42)
    : Math.random() * 0.56 - 0.28;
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

export function createInitialWorld(
  config: GameConfig,
  testMode: SpecialTestMode | null = null
): WorldState {
  const dir: 1 | -1 = Math.random() < 0.5 ? 1 : -1;
  const world: WorldState = {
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
    lilyPads: [],
    wallBarriers: [],
    perimeterFires: [],
    shieldPopups: [],
    tetris: null,
    tetrisTriggeredCount: 0,
    pinball: null,
    pinballTriggeredCount: 0,
    pacman: null,
    pacmanTriggeredCount: 0,
  };

  if (testMode === 'PINBALL_MODE') {
    world.pinball = createPinballModeState();
    world.pinballTriggeredCount = 1;
    world.serveTimer = 0.45;
    world.balls = [createBall(1, dir, 520, true)];
  } else if (testMode === 'TETRIS_DUEL') {
    world.tetris = createTetrisDuelState();
    world.tetrisTriggeredCount = 1;
    world.serveTimer = 0;
  } else if (testMode === 'PACMAN_DUEL') {
    world.pacman = createPacManDuelState();
    world.pacmanTriggeredCount = 1;
    world.serveTimer = 0;
  } else if (testMode === 'ALL_POWERUPS') {
    world.serveTimer = 0.3;
    world.orbSpawnTimer = 1.5;
    world.orbs.push(
      {
        id: world.nextEntityId++,
        type: 'TURBO_BALL',
        x: COURT_WIDTH * 0.45,
        y: COURT_HEIGHT * 0.24,
        radius: 17,
        pulsePhase: 0,
        ttl: 24,
      },
      {
        id: world.nextEntityId++,
        type: 'SHIELD',
        x: COURT_WIDTH * 0.55,
        y: COURT_HEIGHT * 0.42,
        radius: 17,
        pulsePhase: 0.8,
        ttl: 24,
      },
      {
        id: world.nextEntityId++,
        type: 'FROG_PET',
        x: COURT_WIDTH * 0.45,
        y: COURT_HEIGHT * 0.59,
        radius: 17,
        pulsePhase: 1.6,
        ttl: 24,
      },
      {
        id: world.nextEntityId++,
        type: 'WALL_PET',
        x: COURT_WIDTH * 0.55,
        y: COURT_HEIGHT * 0.76,
        radius: 17,
        pulsePhase: 2.4,
        ttl: 24,
      }
    );
  }

  return world;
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
  let returningToCenter = false;

  if (targetBall) {
    if (difficulty === 'CASUAL') {
      targetY = targetBall.y + Math.sin(targetBall.x * 0.025 + targetBall.id) * 32;
    } else if (difficulty === 'TACTICAL') {
      // Only predict bounce trajectory once the ball crosses well past midfield,
      // and include slight human tracking imprecision so sharp angled shots can score.
      const pastMidfield = isLeftSide
        ? targetBall.x < COURT_WIDTH * 0.44
        : targetBall.x > COURT_WIDTH * 0.56;
      const baseTarget = pastMidfield
        ? predictBallYAtX(targetBall, paddle.x)
        : targetBall.y;
      const humanOffset = Math.sin(targetBall.id * 1.9 + targetBall.x * 0.012) * 18;
      targetY = baseTarget + humanOffset;
    } else {
      targetY = predictBallYAtX(targetBall, paddle.x);
    }

    const closeEnough = isLeftSide
      ? targetBall.x < paddle.x + 85
      : targetBall.x > paddle.x - 85;
    if (
      closeEnough &&
      paddle.smashCharge >= 100 &&
      (difficulty === 'UNBEATABLE' || (difficulty === 'TACTICAL' && Math.random() < 0.025))
    ) {
      paddle.smashCharge = 0;
      paddle.smashActiveTimer = 0.22;
    }
  } else {
    returningToCenter = true;
  }

  const baseSpeedMult =
    difficulty === 'CASUAL'
      ? 0.56
      : difficulty === 'TACTICAL'
        ? 0.74 + Math.min(0.22, survivalLevel * 0.012)
        : 1.15;

  const speedMult = returningToCenter && difficulty !== 'UNBEATABLE'
    ? baseSpeedMult * 0.5
    : baseSpeedMult;

  const maxStep = CPU_BASE_PADDLE_SPEED * speedMult * dt;
  const center = paddle.y + paddle.height / 2;
  const diff = targetY - center;
  const deadzone = difficulty === 'CASUAL' ? 16 : difficulty === 'TACTICAL' ? 10 : 5;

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
    // Follow player paddle smoothly while patrolling
    pet.y += (targetY - pet.y) * Math.min(1, dt * 11);
    pet.aimOffsetY = 0;

    if (pet.spitCooldown <= 0) {
      // Check if any free ball enters Pet's catch radius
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
          const isFrog = pet.kind === 'FROG';
          const color = isFrog ? '#4ADE80' : '#F472B6';
          spawnParticles(world, pet.x, pet.y, color, 14, 1.0);
          if (!attractMode) {
            addCallout(world, pet.x, pet.y - 24, isFrog ? 'Sapinho!' : 'Pet 1,5s!', color);
            if (isFrog) {
              soundFX.playFrogRibbit();
            } else {
              soundFX.playPetCatch();
            }
          }
          break;
        }
      }
    }
  } else {
    // Holding the ball for 1.5s: follow the paddle closely so player can aim!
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
      // Spit the ball rapidly in the aimed direction!
      const isFrog = pet.kind === 'FROG';
      const dirX = side === 1 ? 1 : -1;
      const launchSpeed = Math.min(
        BALL_TURBO_MAX_SPEED,
        Math.max(840, heldBall.speed * 1.44)
      );
      const aimAngle = Math.max(
        -0.62,
        Math.min(0.62, (pet.aimOffsetY / 320))
      );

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
      pet.active = false; // 1 catch-and-spit cycle per orb

      if (isFrog) {
        // Frog spits 2 Vitória-Régia lily pads into the middle of the map!
        if (world.lilyPads.length > 4) {
          world.lilyPads = world.lilyPads.slice(world.lilyPads.length - 4);
        }
        const midSpanY = COURT_HEIGHT - COURT_PADDING * 2;
        const pad1Y = COURT_PADDING + 75 + Math.random() * (midSpanY * 0.28);
        const pad2Y = COURT_HEIGHT - COURT_PADDING - 75 - Math.random() * (midSpanY * 0.28);
        world.lilyPads.push(
          {
            id: world.nextEntityId++,
            x: COURT_WIDTH * (0.41 + Math.random() * 0.18),
            y: pad1Y,
            radius: 24,
            angle: Math.random() * Math.PI * 2,
            ttl: 11,
            hitFlash: 0,
          },
          {
            id: world.nextEntityId++,
            x: COURT_WIDTH * (0.41 + Math.random() * 0.18),
            y: pad2Y,
            radius: 24,
            angle: Math.random() * Math.PI * 2,
            ttl: 11,
            hitFlash: 0,
          }
        );
      }

      world.hitStopTimer = 0.035;
      world.shakeTimer = 0.18;
      world.shakeIntensity = 6.5;
      spawnParticles(world, pet.x, pet.y, isFrog ? '#4ADE80' : '#F472B6', 22, 1.45);
      spawnParticles(world, pet.x, pet.y, isFrog ? '#38BDF8' : '#FACC15', 14, 1.3);
      if (!attractMode) {
        addCallout(
          world,
          pet.x,
          pet.y - 24,
          isFrog ? 'VITÓRIA-RÉGIA!' : 'DISPARO!',
          isFrog ? '#4ADE80' : '#F472B6'
        );
        if (isFrog) {
          soundFX.playFrogRibbit();
        }
        soundFX.playPetSpit();
      }
    }
  }
}

function applyPowerUp(
  world: WorldState,
  orb: PowerUpOrb,
  receiver: 1 | 2,
  ball: Ball,
  silent: boolean
): void {
  const paddle = receiver === 1 ? world.p1 : world.p2;
  const meta = POWERUP_LABELS[orb.type];
  world.stats.powerUpsCollected += 1;

  if (orb.type === 'EXPAND_PADDLE') {
    paddle.expandTimer = 8.5;
    paddle.height = PADDLE_EXPANDED_HEIGHT;
    paddle.y -= (PADDLE_EXPANDED_HEIGHT - paddle.baseHeight) / 2;
    clampPaddle(paddle);
  } else if (orb.type === 'SHIELD') {
    paddle.hasShield = true;
    world.shieldPopups.push({
      id: world.nextEntityId++,
      x: receiver === 1 ? COURT_PADDING + 76 : COURT_WIDTH - COURT_PADDING - 76,
      y: Math.max(COURT_PADDING + 80, Math.min(COURT_HEIGHT - COURT_PADDING - 50, paddle.y + paddle.height / 2)),
      progress: 0,
    });
    spawnParticles(world, orb.x, orb.y, meta.color, 18, 1.15);
    addCallout(world, orb.x, orb.y - 14, meta.label, meta.color);
    if (!silent) {
      soundFX.playShieldActivate();
    }
    return;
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
    world.perimeterFires.push({
      id: world.nextEntityId++,
      startSide: receiver,
      progress: 0,
    });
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
  } else if (orb.type === 'GUARDIAN_PET' || orb.type === 'FROG_PET') {
    paddle.pet.active = true;
    paddle.pet.kind = orb.type === 'FROG_PET' ? 'FROG' : 'CLASSIC';
    paddle.pet.holdingBallId = null;
    paddle.pet.holdTimer = 0;
    paddle.pet.spitCooldown = 0;
    paddle.pet.y = paddle.y + paddle.height / 2;
    spawnParticles(world, orb.x, orb.y, meta.color, 18, 1.15);
    addCallout(world, orb.x, orb.y - 14, meta.label, meta.color);
    if (!silent) {
      soundFX.playPetPlush();
    }
    return;
  } else if (orb.type === 'WALL_PET') {
    const totalWallH = (COURT_HEIGHT - COURT_PADDING * 2) / 3;
    const segmentH = totalWallH / 2;
    const wallW = 18;
    const wallX =
      receiver === 1 ? COURT_PADDING + 6 : COURT_WIDTH - COURT_PADDING - 6 - wallW;
    const topWallY = COURT_PADDING;
    const bottomWallY = COURT_HEIGHT - COURT_PADDING - segmentH;

    world.wallBarriers = world.wallBarriers.filter((w) => w.side !== receiver);
    world.wallBarriers.push(
      {
        side: receiver,
        x: wallX,
        y: topWallY,
        width: wallW,
        height: segmentH,
        timer: 7.0,
        duration: 7.0,
        hitFlash: 0.4,
      },
      {
        side: receiver,
        x: wallX,
        y: bottomWallY,
        width: wallW,
        height: segmentH,
        timer: 7.0,
        duration: 7.0,
        hitFlash: 0.4,
      }
    );
    spawnParticles(world, orb.x, orb.y, meta.color, 20, 1.2);
    addCallout(world, orb.x, orb.y - 14, meta.label, meta.color);
    if (!silent) {
      soundFX.playPetPlush();
    }
    return;
  } else if (orb.type === 'TETRIS_DUEL' && !silent) {
    world.tetris = createTetrisDuelState();
    world.tetrisTriggeredCount += 1;
    world.orbs = [];
    world.shakeTimer = 0.2;
    world.shakeIntensity = 6;
    spawnParticles(world, orb.x, orb.y, meta.color, 28, 1.35);
    addCallout(world, orb.x, orb.y - 16, meta.label, meta.color);
    soundFX.playTetrisIntro();
    return;
  } else if (orb.type === 'PINBALL_MODE' && !silent) {
    world.pinball = createPinballModeState();
    world.pinballTriggeredCount += 1;
    world.orbs = [];
    world.lilyPads = [];
    world.wallBarriers = [];
    world.p1.pet.holdingBallId = null;
    world.p2.pet.holdingBallId = null;
    world.serveTimer = 0.5;
    world.shakeTimer = 0.2;
    world.shakeIntensity = 6;
    world.balls = [
      createBall(world.nextEntityId++, receiver === 1 ? 1 : -1, 520, true),
    ];
    spawnParticles(world, orb.x, orb.y, '#FFFFFF', 28, 1.35);
    addCallout(world, orb.x, orb.y - 16, meta.label, meta.color);
    soundFX.playPinballStart();
    return;
  } else if (orb.type === 'PACMAN_DUEL' && !silent) {
    world.pacman = createPacManDuelState();
    world.pacmanTriggeredCount += 1;
    world.orbs = [];
    world.shakeTimer = 0.2;
    world.shakeIntensity = 6;
    spawnParticles(world, orb.x, orb.y, '#FACC15', 28, 1.35);
    addCallout(world, orb.x, orb.y - 16, meta.label, meta.color);
    soundFX.playPacManIntro();
    return;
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

  world.perimeterFires = world.perimeterFires.filter((fx) => {
    fx.progress += dt * 0.85;
    return fx.progress < 1;
  });

  world.shieldPopups = world.shieldPopups.filter((sp) => {
    sp.progress += dt * 1.05;
    return sp.progress < 1;
  });

  world.lilyPads = world.lilyPads.filter((pad) => {
    pad.ttl -= dt;
    if (pad.hitFlash > 0) {
      pad.hitFlash = Math.max(0, pad.hitFlash - dt * 4);
    }
    return pad.ttl > 0;
  });

  world.wallBarriers = world.wallBarriers.filter((wall) => {
    wall.timer -= dt;
    if (wall.hitFlash > 0) {
      wall.hitFlash = Math.max(0, wall.hitFlash - dt * 4.5);
    }
    return wall.timer > 0;
  });

  if (world.hitStopTimer > 0) {
    world.hitStopTimer = Math.max(0, world.hitStopTimer - dt);
    return { matchEnded: false };
  }

  if (!attractMode) {
    world.stats.elapsedSeconds += dt;
  }

  // If Tetris Duel mode is active, run Tetris Duel until completion
  if (world.tetris && !attractMode) {
    const { completed, winner } = stepTetrisDuel(world.tetris, config, input, dt, attractMode);
    if (completed) {
      if (config.mode === 'SURVIVAL') {
        if (winner === 1) {
          world.stats.survivalPoints += 500;
          world.stats.lives = Math.min(3, world.stats.lives + 1);
          addCallout(world, COURT_WIDTH / 2, COURT_HEIGHT / 2 - 20, '+500 PTS & +1 VIDA!', '#10B981');
          soundFX.playScore(true);
        } else {
          world.stats.lives = Math.max(0, world.stats.lives - 1);
          world.stats.score2 += 1;
          addCallout(world, COURT_WIDTH / 2, COURT_HEIGHT / 2 - 20, '-1 VIDA!', '#EF4444');
          soundFX.playScore(false);
        }
      } else {
        if (winner === 1) {
          world.stats.score1 += 3;
          addCallout(world, COURT_WIDTH / 2, COURT_HEIGHT / 2 - 20, 'TETRIS J1 +3 PTS!', '#10B981');
          soundFX.playScore(true);
        } else if (winner === 2) {
          world.stats.score2 += 3;
          addCallout(world, COURT_WIDTH / 2, COURT_HEIGHT / 2 - 20, 'TETRIS +3 PTS!', '#3B82F6');
          soundFX.playScore(false);
        }
      }

      world.tetris = null;
      world.serveTimer = 0.9;
      world.orbSpawnTimer = 5.5;
      // Reset balls cleanly at center for Pong resumption
      const dir: 1 | -1 = winner === 1 ? 1 : -1;
      world.serveDirection = dir;
      world.balls = [createBall(world.nextEntityId++, dir, BALL_BASE_SPEED)];
      world.p1.pet.holdingBallId = null;
      world.p2.pet.holdingBallId = null;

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
    return { matchEnded: false };
  }

  // If Pac-Man Duel mode is active, run Pac-Man Maze Duel until completion
  if (world.pacman && !attractMode) {
    const { completed, winner } = stepPacManDuel(world.pacman, config, input, dt, attractMode);
    if (completed) {
      if (config.mode === 'SURVIVAL') {
        if (winner === 1) {
          world.stats.survivalPoints += 500;
          world.stats.lives = Math.min(3, world.stats.lives + 1);
          addCallout(world, COURT_WIDTH / 2, COURT_HEIGHT / 2 - 20, '+500 PTS & +1 VIDA!', '#FACC15');
          soundFX.playScore(true);
        } else {
          world.stats.lives = Math.max(0, world.stats.lives - 1);
          world.stats.score2 += 1;
          addCallout(world, COURT_WIDTH / 2, COURT_HEIGHT / 2 - 20, '-1 VIDA!', '#EF4444');
          soundFX.playScore(false);
        }
      } else {
        if (winner === 1) {
          world.stats.score1 += 3;
          addCallout(world, COURT_WIDTH / 2, COURT_HEIGHT / 2 - 20, 'PAC-MAN J1 +3 PTS!', '#FACC15');
          soundFX.playScore(true);
        } else if (winner === 2) {
          world.stats.score2 += 3;
          addCallout(world, COURT_WIDTH / 2, COURT_HEIGHT / 2 - 20, 'FANTASMA +3 PTS!', '#EF4444');
          soundFX.playScore(false);
        }
      }

      world.pacman = null;
      world.serveTimer = 0.9;
      world.orbSpawnTimer = 5.5;
      const dir: 1 | -1 = winner === 1 ? 1 : -1;
      world.serveDirection = dir;
      world.balls = [createBall(world.nextEntityId++, dir, BALL_BASE_SPEED)];
      world.p1.pet.holdingBallId = null;
      world.p2.pet.holdingBallId = null;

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
    return { matchEnded: false };
  }

  // If Pinball Mode is active, step flippers, bumpers, obstacles & hole-duel timer
  if (world.pinball && !attractMode) {
    const { completed, winner } = stepPinballMode(
      world.pinball,
      config,
      input,
      world.balls,
      dt,
      attractMode
    );
    if (completed) {
      if (config.mode === 'SURVIVAL') {
        if (winner === 1) {
          world.stats.survivalPoints += 400;
          addCallout(world, COURT_WIDTH / 2, COURT_HEIGHT / 2 - 20, 'PINBALL +400 PTS!', '#10B981');
          soundFX.playScore(true);
        } else {
          world.stats.lives = Math.max(0, world.stats.lives - 1);
          world.stats.score2 += 1;
          addCallout(world, COURT_WIDTH / 2, COURT_HEIGHT / 2 - 20, 'PINBALL -1 VIDA!', '#EF4444');
          soundFX.playScore(false);
        }
      } else {
        if (winner === 1) {
          world.stats.score1 += 2;
          addCallout(world, COURT_WIDTH / 2, COURT_HEIGHT / 2 - 20, 'PINBALL J1 +2 PTS!', '#10B981');
          soundFX.playScore(true);
        } else if (winner === 2) {
          world.stats.score2 += 2;
          addCallout(world, COURT_WIDTH / 2, COURT_HEIGHT / 2 - 20, 'PINBALL +2 PTS!', '#3B82F6');
          soundFX.playScore(false);
        }
      }

      world.pinball = null;
      world.serveTimer = 0.7;
      world.orbSpawnTimer = 5.5;
      const dir: 1 | -1 = winner === 1 ? 1 : -1;
      world.serveDirection = dir;
      world.balls = [createBall(world.nextEntityId++, dir, BALL_BASE_SPEED)];
      world.p1.pet.holdingBallId = null;
      world.p2.pet.holdingBallId = null;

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
      return { matchEnded: false };
    }
  }

  // Update Paddles & Pets (skip standard Pong paddles while Pinball flippers guard the sides)
  if (!world.pinball) {
    if (attractMode) {
      updateCpuPaddle(world.p1, world.balls, 'TACTICAL', dt, true);
      updatePaddleTimers(world.p1, dt, false);
    } else {
      if (config.mouseControlP1 && input.pointerY !== null) {
        const targetTop = input.pointerY - world.p1.height / 2;
        const prevY = world.p1.y;
        const diff = targetTop - prevY;
        const maxMove = PADDLE_SPEED * 1.2 * dt;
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
  }

  if (world.serveTimer > 0) {
    world.serveTimer = Math.max(0, world.serveTimer - dt);
    return { matchEnded: false };
  }

  // Update Guardian Pets (only outside Pinball Mode)
  if (!world.pinball) {
    updateGuardianPet(world, world.p1, 1, dt, attractMode);
    updateGuardianPet(world, world.p2, 2, dt, attractMode);
  }

  // Spawn Power-up Orbs (pause spawning while Pinball mode is active)
  if (!attractMode && config.powerUpsEnabled && !world.pinball && world.orbs.length < 2) {
    world.orbSpawnTimer -= dt;
    if (world.orbSpawnTimer <= 0) {
      let type: PowerUpType;
      const hasModeOrb = world.orbs.some((o) => MODE_SHIFT_TYPES.includes(o.type));

      if (hasModeOrb) {
        const normalPool = POWERUP_TYPES.filter((t) => !MODE_SHIFT_TYPES.includes(t));
        type = normalPool[Math.floor(Math.random() * normalPool.length)];
      } else if (Math.random() < 0.45) {
        type = 'PINBALL_MODE';
      } else {
        const untriggeredOtherModes: PowerUpType[] = [];
        if (world.tetrisTriggeredCount === 0) untriggeredOtherModes.push('TETRIS_DUEL');
        if (world.pacmanTriggeredCount === 0) untriggeredOtherModes.push('PACMAN_DUEL');

        if (
          untriggeredOtherModes.length > 0 &&
          world.stats.elapsedSeconds > 3 &&
          Math.random() < 0.55
        ) {
          type =
            untriggeredOtherModes[
              Math.floor(Math.random() * untriggeredOtherModes.length)
            ];
        } else {
          const otherPool = POWERUP_TYPES.filter((t) => t !== 'PINBALL_MODE');
          type = otherPool[Math.floor(Math.random() * otherPool.length)];
        }
      }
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

  // Sub-stepped Ball Physics (10 substeps prevents tunneling up to 360 km/h)
  const SUBSTEPS = 10;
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

    if (world.pinball) {
      const flipEvt = applyPinballGravityAndFlip(world.pinball, ball, dt, attractMode);
      if (flipEvt?.flipped) {
        const fxColor = flipEvt.toRight ? '#38BDF8' : '#FB7185';
        spawnParticles(world, PINBALL_CENTER_X, ball.y, fxColor, 16, 1.25);
        spawnParticles(world, PINBALL_CENTER_X, ball.y, '#FFFFFF', 8, 1.0);
        world.shakeTimer = Math.max(world.shakeTimer, 0.09);
        world.shakeIntensity = Math.max(world.shakeIntensity, 3);
      }
      world.stats.maxSpeedKmh = Math.max(
        world.stats.maxSpeedKmh,
        Math.round(ball.speed * 0.18)
      );
    }

    for (let step = 0; step < SUBSTEPS; step++) {
      ball.x += ball.vx * subDt;
      ball.y += ball.vy * subDt;

      // Top & Bottom Wall Collisions
      const minY = COURT_PADDING + ball.radius;
      const maxY = COURT_HEIGHT - COURT_PADDING - ball.radius;
      if (ball.y <= minY) {
        ball.y = minY;
        if (world.pinball) {
          ball.vy = Math.abs(ball.vy) * 0.85;
          ball.vx *= 0.985;
          ball.speed = Math.hypot(ball.vx, ball.vy);
        } else {
          ball.vy = Math.abs(ball.vy);
        }
        spawnParticles(world, ball.x, minY, '#06B6D4', 6, 0.65);
        if (!attractMode) soundFX.playWallBounce();
      } else if (ball.y >= maxY) {
        ball.y = maxY;
        if (world.pinball) {
          ball.vy = -Math.abs(ball.vy) * 0.85;
          ball.vx *= 0.985;
          ball.speed = Math.hypot(ball.vx, ball.vy);
        } else {
          ball.vy = -Math.abs(ball.vy);
        }
        spawnParticles(world, ball.x, maxY, '#06B6D4', 6, 0.65);
        if (!attractMode) soundFX.playWallBounce();
      }

      // Pinball Table Collisions (rails, catapult flippers, bumpers & geometric obstacles)
      if (world.pinball) {
        const tableHit = collideBallWithPinballTable(
          world.pinball,
          ball,
          PINBALL_MAX_SPEED,
          attractMode
        );
        if (tableHit) {
          const bigHit = tableHit.kind === 'FLIPPER' || tableHit.kind === 'BUMPER';
          spawnParticles(
            world,
            tableHit.hitX,
            tableHit.hitY,
            tableHit.color,
            bigHit ? 14 : 10,
            bigHit ? 1.25 : 1.05
          );
          if (tableHit.kind === 'FLIPPER') {
            world.shakeTimer = 0.08;
            world.shakeIntensity = 3.5;
          } else if (tableHit.kind === 'BUMPER') {
            world.shakeTimer = Math.max(world.shakeTimer, 0.05);
            world.shakeIntensity = Math.max(world.shakeIntensity, 2.2);
          }
          const kmh = Math.round(ball.speed * 0.18);
          world.stats.maxSpeedKmh = Math.max(world.stats.maxSpeedKmh, kmh);
        }
      }

      // Vitória-Régia (Lily Pad) Collisions in middle of court
      for (const pad of world.lilyPads) {
        const dx = ball.x - pad.x;
        const dy = ball.y - pad.y;
        const minDist = ball.radius + pad.radius;
        const distSq = dx * dx + dy * dy;
        if (distSq <= minDist * minDist && distSq > 0.0001) {
          const dist = Math.sqrt(distSq);
          const nx = dx / dist;
          const ny = dy / dist;
          ball.x = pad.x + nx * (minDist + 1.5);
          ball.y = pad.y + ny * (minDist + 1.5);

          const dot = ball.vx * nx + ball.vy * ny;
          let rvx = ball.vx - 2 * dot * nx;
          let rvy = ball.vy - 2 * dot * ny;
          // Slight organic deflection so it disrupts ball trajectory
          rvy += (Math.random() - 0.5) * 90;
          const mag = Math.hypot(rvx, rvy) || 1;
          ball.vx = (rvx / mag) * ball.speed;
          ball.vy = (rvy / mag) * ball.speed;

          pad.hitFlash = 1;
          spawnParticles(world, ball.x, ball.y, '#4ADE80', 10, 0.9);
          spawnParticles(world, ball.x, ball.y, '#38BDF8', 6, 0.8);
          if (!attractMode) soundFX.playLilyPadBounce();
        }
      }

      // Check Power-up Orbs
      if (!attractMode && config.powerUpsEnabled) {
        let modeShifted = false;
        for (let i = world.orbs.length - 1; i >= 0; i--) {
          const orb = world.orbs[i];
          if (!orb) continue;
          const dx = ball.x - orb.x;
          const dy = ball.y - orb.y;
          const hitDist = ball.radius + orb.radius;
          if (dx * dx + dy * dy <= hitDist * hitDist) {
            const receiver: 1 | 2 = ball.lastHitBy ?? (ball.vx > 0 ? 1 : 2);
            const isModeShift = MODE_SHIFT_TYPES.includes(orb.type);
            world.orbs.splice(i, 1);
            applyPowerUp(world, orb, receiver, ball, attractMode);
            if (isModeShift) {
              modeShifted = true;
              break;
            }
          }
        }
        if (modeShifted) {
          return { matchEnded: false };
        }
      }

      // Paddle 1 Collision (disabled in Pinball Mode where flippers defend the holes)
      if (
        !world.pinball &&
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
        const maxCap = ball.isTurbo || isSmash ? BALL_TURBO_MAX_SPEED : BALL_MAX_SPEED;
        const speedBoost = isSmash ? 1.32 : 1.045;
        ball.speed = Math.max(ball.speed, Math.min(maxCap, ball.speed * speedBoost));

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

      // Paddle 2 Collision (disabled in Pinball Mode)
      if (
        !world.pinball &&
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
        const maxCap = ball.isTurbo || isSmash ? BALL_TURBO_MAX_SPEED : BALL_MAX_SPEED;
        const speedBoost = isSmash ? 1.32 : 1.045;
        ball.speed = Math.max(ball.speed, Math.min(maxCap, ball.speed * speedBoost));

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

      // Angry Concrete Wall Barrier Check (protects top & bottom extremities, leaving a middle passage, for 7s)
      for (const wall of world.wallBarriers) {
        const closestX = Math.max(wall.x, Math.min(ball.x, wall.x + wall.width));
        const closestY = Math.max(wall.y, Math.min(ball.y, wall.y + wall.height));
        const dx = ball.x - closestX;
        const dy = ball.y - closestY;
        const distSq = dx * dx + dy * dy;

        if (distSq <= ball.radius * ball.radius) {
          const hitTopOrBottomEdge =
            Math.abs(dy) > Math.abs(dx) &&
            ball.x >= wall.x - ball.radius * 0.4 &&
            ball.x <= wall.x + wall.width + ball.radius * 0.4;

          if (hitTopOrBottomEdge) {
            if (ball.y < wall.y + wall.height / 2) {
              ball.y = wall.y - ball.radius - 0.5;
              ball.vy = -Math.abs(ball.vy);
            } else {
              ball.y = wall.y + wall.height + ball.radius + 0.5;
              ball.vy = Math.abs(ball.vy);
            }
            wall.hitFlash = 1;
            spawnParticles(world, ball.x, ball.y, '#EA580C', 14, 1.0);
            if (!attractMode) soundFX.playConcreteWallHit();
          } else if (wall.side === 1 && ball.vx < 0) {
            ball.x = wall.x + wall.width + ball.radius;
            ball.vx = Math.abs(ball.vx);
            wall.hitFlash = 1;
            spawnParticles(world, ball.x, ball.y, '#EA580C', 16, 1.1);
            addCallout(world, ball.x + 34, ball.y, 'TIJOLO!', '#FB923C');
            if (!attractMode) soundFX.playConcreteWallHit();
          } else if (wall.side === 2 && ball.vx > 0) {
            ball.x = wall.x - ball.radius;
            ball.vx = -Math.abs(ball.vx);
            wall.hitFlash = 1;
            spawnParticles(world, ball.x, ball.y, '#EA580C', 16, 1.1);
            addCallout(world, ball.x - 34, ball.y, 'TIJOLO!', '#FB923C');
            if (!attractMode) soundFX.playConcreteWallHit();
          }
        }
      }

      // Shield Check (Left)
      if (!world.pinball && ball.x - ball.radius <= COURT_PADDING + 8 && ball.vx < 0 && world.p1.hasShield) {
        world.p1.hasShield = false;
        ball.x = COURT_PADDING + 10 + ball.radius;
        ball.vx = Math.abs(ball.vx);
        spawnParticles(world, ball.x, ball.y, '#06B6D4', 18, 1.1);
        addCallout(world, ball.x + 36, ball.y, 'Escudo!', '#06B6D4');
        if (!attractMode) soundFX.playShieldSave();
      }

      // Shield Check (Right)
      if (
        !world.pinball &&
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

      // Goal Check (or Pinball Hole Drain Check)
      const leftGoalX = world.pinball ? COURT_PADDING + 6 : COURT_PADDING - ball.radius;
      const rightGoalX = world.pinball ? COURT_WIDTH - COURT_PADDING - 6 : COURT_WIDTH - COURT_PADDING + ball.radius;

      if (ball.x < leftGoalX) {
        ballsToRemove.add(ball.id);
        if (world.pinball) {
          world.pinball.score2 += 1;
          if (!attractMode) {
            addCallout(world, world.pinball.railX1 + 48, ball.y, 'BURACO! +1', '#3B82F6');
            soundFX.playScore(false);
            world.shakeTimer = 0.22;
            world.shakeIntensity = 6.5;
          }
        } else if (!attractMode) {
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
      } else if (ball.x > rightGoalX) {
        ballsToRemove.add(ball.id);
        if (world.pinball) {
          world.pinball.score1 += 1;
          if (!attractMode) {
            addCallout(world, world.pinball.railX2 - 48, ball.y, 'BURACO! +1', '#EF4444');
            soundFX.playScore(true);
            world.shakeTimer = 0.22;
            world.shakeIntensity = 6.5;
          }
        } else if (!attractMode) {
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

  // Check Victory / Game Over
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

  // Respawn ball if none left on court
  if (world.balls.length === 0) {
    world.stats.currentRally = 0;
    world.serveTimer = attractMode ? 0.2 : world.pinball ? 0.55 : 0.65;
    if (world.pinball) {
      world.pinball.ballSide = null;
      world.balls.push(createBall(world.nextEntityId++, world.serveDirection, 520, true));
    } else {
      world.balls.push(createBall(world.nextEntityId++, world.serveDirection, BALL_BASE_SPEED));
    }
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
    lilyPads: world.lilyPads.map((p) => ({ ...p })),
    wallBarriers: world.wallBarriers.map((w) => ({ ...w })),
    perimeterFires: world.perimeterFires.map((f) => ({ ...f })),
    shieldPopups: world.shieldPopups.map((s) => ({ ...s })),
    tetris: world.tetris ? extractTetrisSnapshot(world.tetris) : null,
    pinball: world.pinball ? extractPinballSnapshot(world.pinball) : null,
    pacman: world.pacman ? extractPacManSnapshot(world.pacman) : null,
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

  // Preserve trails smoothly by ball id on guest client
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
  world.lilyPads = snap.lilyPads.map((p) => ({ ...p }));
  world.wallBarriers = snap.wallBarriers.map((w) => ({ ...w }));
  world.perimeterFires = snap.perimeterFires.map((f) => ({ ...f }));
  world.shieldPopups = snap.shieldPopups.map((s) => ({ ...s }));

  const hadTetris = world.tetris !== null;
  world.tetris = snap.tetris ? applyTetrisSnapshot(snap.tetris) : null;
  if (!hadTetris && world.tetris) {
    soundFX.playTetrisIntro();
  } else if (hadTetris && !world.tetris) {
    soundFX.stopTetrisMusic();
  }

  const hadPinball = world.pinball !== null;
  world.pinball = snap.pinball ? applyPinballSnapshot(snap.pinball) : null;
  if (!hadPinball && world.pinball) {
    soundFX.playPinballStart();
  }

  const hadPacman = world.pacman !== null;
  world.pacman = snap.pacman ? applyPacManSnapshot(snap.pacman) : null;
  if (!hadPacman && world.pacman) {
    soundFX.playPacManIntro();
  } else if (hadPacman && !world.pacman) {
    soundFX.stopTetrisMusic();
  }
}
