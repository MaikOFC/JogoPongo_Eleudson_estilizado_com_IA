import {
  Difficulty,
  GameConfig,
  InputState,
  MazeDirection,
  PacManActor,
  PacManDuelSnapshot,
  PacManDuelState,
} from '../types/game';
import { soundFX } from '../utils/sound';

export const MAZE_COLS = 25;
export const MAZE_ROWS = 17;
export const TUNNEL_ROW = 8;

// Balanced symmetric 25x17 maze inspired by classic Pac-Man:
// '#' = wall, '.' = pellet, ' ' = open path without pellet, 'T' = wrap-around tunnel
export const PACMAN_MAZE_LAYOUT: readonly string[] = [
  '#########################', // 0
  '#...........#...........#', // 1
  '#.###.#####.#.#####.###.#', // 2
  '#.......................#', // 3
  '#.###.#.#########.#.###.#', // 4
  '#.....#.....#.....#.....#', // 5
  '#####.#####.#.#####.#####', // 6
  '#####.#...........#.#####', // 7
  'T........... ...........T', // 8 (warp tunnel left <-> right)
  '#####.#.#########.#.#####', // 9
  '#.....#...........#.....#', // 10
  '#.###.#.#########.#.###.#', // 11
  '#.......................#', // 12
  '#.###.#####.#.#####.###.#', // 13
  '#.###.#####.#.#####.###.#', // 14
  '#........... ...........#', // 15 (Pac-Man starts at 12,15)
  '#########################', // 16
];

const LIGHTNING_SPAWNS: Array<{ col: number; row: number }> = [
  { col: 12, row: 3 },
  { col: 12, row: 12 },
  { col: 5, row: 8 },
  { col: 19, row: 8 },
];

const PACMAN_SPEED = 5.6; // tiles/sec (Pac-Man is faster by default)
const GHOST_NORMAL_SPEED = 4.75; // tiles/sec
const GHOST_BOOST_SPEED = 6.95; // tiles/sec (Faster than Pac-Man when boosted!)
const GHOST_BOOST_DURATION = 4.5;

export function isWallTile(col: number, row: number): boolean {
  if (row < 0 || row >= MAZE_ROWS) return true;
  if (col < 0 || col >= MAZE_COLS) {
    return row !== TUNNEL_ROW;
  }
  return PACMAN_MAZE_LAYOUT[row][col] === '#';
}

function dirDelta(dir: MazeDirection): { dx: number; dy: number } {
  switch (dir) {
    case 'UP':
      return { dx: 0, dy: -1 };
    case 'DOWN':
      return { dx: 0, dy: 1 };
    case 'LEFT':
      return { dx: -1, dy: 0 };
    case 'RIGHT':
      return { dx: 1, dy: 0 };
    default:
      return { dx: 0, dy: 0 };
  }
}

function oppositeDir(dir: MazeDirection): MazeDirection {
  switch (dir) {
    case 'UP':
      return 'DOWN';
    case 'DOWN':
      return 'UP';
    case 'LEFT':
      return 'RIGHT';
    case 'RIGHT':
      return 'LEFT';
    default:
      return 'NONE';
  }
}

function pickLightningSpot(pacman: PacManActor): { col: number; row: number } {
  // Pick among central/tunnel spots, preferring ones not right on top of Pac-Man
  const sorted = [...LIGHTNING_SPAWNS].sort((a, b) => {
    const da = Math.hypot(a.col - pacman.x, a.row - pacman.y);
    const db = Math.hypot(b.col - pacman.x, b.row - pacman.y);
    return db - da;
  });
  const topTwo = sorted.slice(0, 2);
  return topTwo[Math.floor(Math.random() * topTwo.length)];
}

export function createPacManDuelState(): PacManDuelState {
  const pellets: boolean[][] = Array.from({ length: MAZE_ROWS }, (_, r) =>
    Array.from({ length: MAZE_COLS }, (_, c) => PACMAN_MAZE_LAYOUT[r][c] === '.')
  );
  let totalPellets = 0;
  for (let r = 0; r < MAZE_ROWS; r++) {
    for (let c = 0; c < MAZE_COLS; c++) {
      if (pellets[r][c]) totalPellets++;
    }
  }

  const pacman: PacManActor = {
    x: 12,
    y: 15,
    dir: 'LEFT',
    desiredDir: 'LEFT',
    chompPhase: 0,
  };

  const ghost: PacManActor = {
    x: 12,
    y: 8,
    dir: 'UP',
    desiredDir: 'UP',
    chompPhase: 0,
  };

  return {
    phase: 'ENTERING',
    transitionProgress: 0,
    phaseTimer: 0,
    elapsed: 0,
    pellets,
    totalPellets,
    pelletsEaten: 0,
    pacman,
    ghost,
    ghostBoostTimer: 0,
    lightning: { col: 12, row: 3 },
    lightningRespawnTimer: 0,
    lightningPulse: 0,
    winner: null,
  };
}

function canMoveInDir(col: number, row: number, dir: MazeDirection): boolean {
  if (dir === 'NONE') return false;
  const { dx, dy } = dirDelta(dir);
  let nextCol = col + dx;
  const nextRow = row + dy;
  if (nextRow === TUNNEL_ROW) {
    if (nextCol < 0) nextCol = MAZE_COLS - 1;
    if (nextCol >= MAZE_COLS) nextCol = 0;
  }
  return !isWallTile(nextCol, nextRow);
}

function moveActor(actor: PacManActor, speed: number, dt: number): void {
  const dist = speed * dt;
  const curCol = Math.round(actor.x);
  const curRow = Math.round(actor.y);

  // Instant reversal on same axis is always allowed
  if (
    actor.desiredDir !== 'NONE' &&
    actor.desiredDir === oppositeDir(actor.dir) &&
    canMoveInDir(curCol, curRow, actor.desiredDir)
  ) {
    actor.dir = actor.desiredDir;
  }

  // Try turning at tile center when perpendicular desiredDir is clear
  if (actor.desiredDir !== 'NONE' && actor.desiredDir !== actor.dir) {
    const nearCenterX = Math.abs(actor.x - curCol) <= Math.max(0.22, dist + 0.06);
    const nearCenterY = Math.abs(actor.y - curRow) <= Math.max(0.22, dist + 0.06);
    if (nearCenterX && nearCenterY && canMoveInDir(curCol, curRow, actor.desiredDir)) {
      actor.x = curCol;
      actor.y = curRow;
      actor.dir = actor.desiredDir;
    }
  }

  if (actor.dir === 'NONE') return;

  const { dx, dy } = dirDelta(actor.dir);
  // Keep aligned to lane axis
  if (dx !== 0) {
    actor.y = curRow;
  } else if (dy !== 0) {
    actor.x = curCol;
  }

  const nextX = actor.x + dx * dist;
  const nextY = actor.y + dy * dist;

  // Tunnel wrap on row 8
  if (curRow === TUNNEL_ROW && dy === 0) {
    if (nextX < -0.45) {
      actor.x = MAZE_COLS - 0.55;
      return;
    }
    if (nextX > MAZE_COLS - 0.55) {
      actor.x = -0.45;
      return;
    }
  }

  // Check wall ahead
  const aheadCol = dx > 0 ? Math.floor(nextX + 0.49) : dx < 0 ? Math.ceil(nextX - 0.49) : curCol;
  const aheadRow = dy > 0 ? Math.floor(nextY + 0.49) : dy < 0 ? Math.ceil(nextY - 0.49) : curRow;

  if (isWallTile(aheadCol, aheadRow)) {
    // Snap cleanly to tile center before the wall
    actor.x = curCol;
    actor.y = curRow;
    // If desiredDir is valid here, turn immediately!
    if (actor.desiredDir !== 'NONE' && canMoveInDir(curCol, curRow, actor.desiredDir)) {
      actor.dir = actor.desiredDir;
    }
  } else {
    actor.x = nextX;
    actor.y = nextY;
  }

  actor.chompPhase += dt * 12;
}

// ==========================================
// BFS Shortest-Path Ghost AI (Supports Tunnel)
// ==========================================
function findBestDirBFS(
  startCol: number,
  startRow: number,
  targetCol: number,
  targetRow: number,
  currentDir: MazeDirection
): MazeDirection {
  const dirs: MazeDirection[] = ['UP', 'DOWN', 'LEFT', 'RIGHT'];
  const clampedStartCol = Math.max(0, Math.min(MAZE_COLS - 1, startCol));
  const clampedStartRow = Math.max(0, Math.min(MAZE_ROWS - 1, startRow));
  const clampedTargetCol = Math.max(0, Math.min(MAZE_COLS - 1, targetCol));
  const clampedTargetRow = Math.max(0, Math.min(MAZE_ROWS - 1, targetRow));

  if (clampedStartCol === clampedTargetCol && clampedStartRow === clampedTargetRow) {
    return currentDir;
  }

  const visited = Array.from({ length: MAZE_ROWS }, () =>
    Array<boolean>(MAZE_COLS).fill(false)
  );
  const queue: Array<{ col: number; row: number; firstDir: MazeDirection }> = [];
  visited[clampedStartRow][clampedStartCol] = true;

  // Enqueue non-reverse neighbors first, fallback to reverse if dead-end
  const orderedDirs = [
    ...dirs.filter((d) => d !== oppositeDir(currentDir)),
    ...dirs.filter((d) => d === oppositeDir(currentDir)),
  ];

  for (const d of orderedDirs) {
    const { dx, dy } = dirDelta(d);
    let nc = clampedStartCol + dx;
    const nr = clampedStartRow + dy;
    if (nr === TUNNEL_ROW) {
      if (nc < 0) nc = MAZE_COLS - 1;
      else if (nc >= MAZE_COLS) nc = 0;
    }
    if (!isWallTile(nc, nr) && !visited[nr][nc]) {
      visited[nr][nc] = true;
      if (nc === clampedTargetCol && nr === clampedTargetRow) return d;
      queue.push({ col: nc, row: nr, firstDir: d });
    }
  }

  let head = 0;
  while (head < queue.length) {
    const cur = queue[head++];
    for (const d of dirs) {
      const { dx, dy } = dirDelta(d);
      let nc = cur.col + dx;
      const nr = cur.row + dy;
      if (nr === TUNNEL_ROW) {
        if (nc < 0) nc = MAZE_COLS - 1;
        else if (nc >= MAZE_COLS) nc = 0;
      }
      if (!isWallTile(nc, nr) && !visited[nr][nc]) {
        visited[nr][nc] = true;
        if (nc === clampedTargetCol && nr === clampedTargetRow) {
          return cur.firstDir;
        }
        queue.push({ col: nc, row: nr, firstDir: cur.firstDir });
      }
    }
  }

  return currentDir;
}

function chooseGhostCpuDir(
  duel: PacManDuelState,
  difficulty: Difficulty
): MazeDirection {
  const gCol = Math.max(0, Math.min(MAZE_COLS - 1, Math.round(duel.ghost.x)));
  const gRow = Math.max(0, Math.min(MAZE_ROWS - 1, Math.round(duel.ghost.y)));

  // Target selection: prioritize Lightning bolt when available & not already boosted!
  let targetCol = Math.round(duel.pacman.x);
  let targetRow = Math.round(duel.pacman.y);

  const pacDist = Math.hypot(duel.pacman.x - gCol, duel.pacman.y - gRow);

  if (duel.lightning && duel.ghostBoostTimer <= 0) {
    const boltDist = Math.hypot(duel.lightning.col - gCol, duel.lightning.row - gRow);
    const shouldSeekBolt =
      difficulty === 'UNBEATABLE'
        ? pacDist > 3.5 || boltDist < pacDist
        : difficulty === 'TACTICAL'
          ? boltDist < 9 && pacDist > 4
          : boltDist < 5 && pacDist > 5;

    if (shouldSeekBolt) {
      targetCol = duel.lightning.col;
      targetRow = duel.lightning.row;
    }
  } else if (difficulty === 'UNBEATABLE' && pacDist > 4) {
    // Ambush 2 tiles ahead of Pac-Man when far away
    const { dx, dy } = dirDelta(duel.pacman.dir);
    const aheadC = Math.max(1, Math.min(MAZE_COLS - 2, targetCol + dx * 2));
    const aheadR = Math.max(1, Math.min(MAZE_ROWS - 2, targetRow + dy * 2));
    if (!isWallTile(aheadC, aheadR)) {
      targetCol = aheadC;
      targetRow = aheadR;
    }
  }

  // On CASUAL, occasionally pick a random valid non-reverse turn at intersections
  if (difficulty === 'CASUAL' && Math.random() < 0.04) {
    const valid = (['UP', 'DOWN', 'LEFT', 'RIGHT'] as MazeDirection[]).filter(
      (d) => d !== oppositeDir(duel.ghost.dir) && canMoveInDir(gCol, gRow, d)
    );
    if (valid.length > 0) {
      return valid[Math.floor(Math.random() * valid.length)];
    }
  }

  return findBestDirBFS(gCol, gRow, targetCol, targetRow, duel.ghost.dir);
}

function readDesiredDir(
  up: boolean,
  down: boolean,
  left: boolean,
  right: boolean
): MazeDirection {
  if (up && !down) return 'UP';
  if (down && !up) return 'DOWN';
  if (left && !right) return 'LEFT';
  if (right && !left) return 'RIGHT';
  return 'NONE';
}

export function stepPacManDuel(
  duel: PacManDuelState,
  config: GameConfig,
  input: InputState,
  dt: number,
  silent: boolean
): { completed: boolean; winner: 1 | 2 | null } {
  duel.lightningPulse += dt * 5;

  if (duel.phase === 'ENTERING') {
    duel.phaseTimer += dt;
    duel.transitionProgress = Math.min(1, duel.phaseTimer / 0.95);
    if (duel.phaseTimer >= 0.95) {
      duel.phase = 'PLAYING';
      duel.phaseTimer = 0;
      duel.transitionProgress = 1;
    }
    return { completed: false, winner: null };
  }

  if (duel.phase === 'RESULT') {
    duel.phaseTimer += dt;
    if (duel.phaseTimer >= 1.75) {
      duel.phase = 'EXITING';
      duel.phaseTimer = 0;
    }
    return { completed: false, winner: duel.winner };
  }

  if (duel.phase === 'EXITING') {
    duel.phaseTimer += dt;
    duel.transitionProgress = Math.max(0, 1 - duel.phaseTimer / 0.6);
    if (duel.phaseTimer >= 0.6) {
      return { completed: true, winner: duel.winner };
    }
    return { completed: false, winner: duel.winner };
  }

  // PLAYING phase
  duel.elapsed += dt;

  // Player 1 = Pac-Man
  const p1Want = readDesiredDir(
    Boolean(input.p1Up),
    Boolean(input.p1Down),
    Boolean(input.p1Left),
    Boolean(input.p1Right)
  );
  if (p1Want !== 'NONE') {
    duel.pacman.desiredDir = p1Want;
  }
  moveActor(duel.pacman, PACMAN_SPEED, dt);

  // Eat Pellet under Pac-Man
  const pCol = Math.round(duel.pacman.x);
  const pRow = Math.round(duel.pacman.y);
  if (
    pRow >= 0 &&
    pRow < MAZE_ROWS &&
    pCol >= 0 &&
    pCol < MAZE_COLS &&
    duel.pellets[pRow][pCol]
  ) {
    duel.pellets[pRow][pCol] = false;
    duel.pelletsEaten += 1;
    if (!silent) {
      soundFX.playPacManChomp();
    }

    if (duel.pelletsEaten >= duel.totalPellets) {
      duel.winner = 1;
      duel.phase = 'RESULT';
      duel.phaseTimer = 0;
      if (!silent) {
        soundFX.stopTetrisMusic();
        soundFX.playVictory();
      }
      return { completed: false, winner: 1 };
    }
  }

  // Player 2 = Ghost (Human in LOCAL_2P/ONLINE_P2P, CPU AI otherwise)
  if (config.mode === 'CPU' || config.mode === 'SURVIVAL') {
    const cpuDiff: Difficulty = config.mode === 'SURVIVAL' ? 'TACTICAL' : config.difficulty;
    duel.ghost.desiredDir = chooseGhostCpuDir(duel, cpuDiff);
  } else {
    const p2Want = readDesiredDir(
      Boolean(input.p2Up),
      Boolean(input.p2Down),
      Boolean(input.p2Left),
      Boolean(input.p2Right)
    );
    if (p2Want !== 'NONE') {
      duel.ghost.desiredDir = p2Want;
    }
  }

  // Ghost Boost timer & speed
  if (duel.ghostBoostTimer > 0) {
    duel.ghostBoostTimer = Math.max(0, duel.ghostBoostTimer - dt);
  }

  // Lightning Respawn if currently absent
  if (!duel.lightning && duel.ghostBoostTimer <= 0) {
    duel.lightningRespawnTimer -= dt;
    if (duel.lightningRespawnTimer <= 0) {
      duel.lightning = pickLightningSpot(duel.pacman);
    }
  }

  const ghostSpeed =
    duel.ghostBoostTimer > 0 ? GHOST_BOOST_SPEED : GHOST_NORMAL_SPEED;
  moveActor(duel.ghost, ghostSpeed, dt);

  // ONLY Ghost can pick up the Lightning Bolt power-up!
  if (duel.lightning) {
    const dBolt = Math.hypot(
      duel.ghost.x - duel.lightning.col,
      duel.ghost.y - duel.lightning.row
    );
    if (dBolt <= 0.65) {
      duel.lightning = null;
      duel.ghostBoostTimer = GHOST_BOOST_DURATION;
      duel.lightningRespawnTimer = 6.0;
      if (!silent) {
        soundFX.playPacManGhostBoost();
      }
    }
  }

  // Check if Ghost caught Pac-Man!
  const catchDist = Math.hypot(duel.pacman.x - duel.ghost.x, duel.pacman.y - duel.ghost.y);
  if (catchDist <= 0.62) {
    duel.winner = 2;
    duel.phase = 'RESULT';
    duel.phaseTimer = 0;
    if (!silent) {
      soundFX.stopTetrisMusic();
      soundFX.playPacManCaught();
    }
  }

  return { completed: false, winner: duel.winner };
}

export function extractPacManSnapshot(duel: PacManDuelState): PacManDuelSnapshot {
  return {
    phase: duel.phase,
    transitionProgress: duel.transitionProgress,
    elapsed: duel.elapsed,
    pellets: duel.pellets.map((r) => r.slice()),
    totalPellets: duel.totalPellets,
    pelletsEaten: duel.pelletsEaten,
    pacman: { ...duel.pacman },
    ghost: { ...duel.ghost },
    ghostBoostTimer: duel.ghostBoostTimer,
    lightning: duel.lightning ? { ...duel.lightning } : null,
    lightningPulse: duel.lightningPulse,
    winner: duel.winner,
  };
}

export function applyPacManSnapshot(snap: PacManDuelSnapshot): PacManDuelState {
  return {
    phase: snap.phase,
    transitionProgress: snap.transitionProgress,
    phaseTimer: 0,
    elapsed: snap.elapsed,
    pellets: snap.pellets.map((r) => r.slice()),
    totalPellets: snap.totalPellets,
    pelletsEaten: snap.pelletsEaten,
    pacman: { ...snap.pacman },
    ghost: { ...snap.ghost },
    ghostBoostTimer: snap.ghostBoostTimer,
    lightning: snap.lightning ? { ...snap.lightning } : null,
    lightningRespawnTimer: 0,
    lightningPulse: snap.lightningPulse,
    winner: snap.winner,
  };
}
