import {
  Difficulty,
  GameConfig,
  InputState,
  TetrisActivePiece,
  TetrisCell,
  TetrisDuelSnapshot,
  TetrisDuelState,
  TetrisPlayerState,
  TetrominoId,
} from '../types/game';
import { soundFX } from '../utils/sound';

export const TETRIS_COLS = 10;
export const TETRIS_ROWS = 20;

const ALL_PIECES: TetrominoId[] = ['I', 'O', 'T', 'S', 'Z', 'J', 'L'];

export const TETROMINO_COLORS: Record<TetrominoId | 'G', string> = {
  I: '#22D3EE', // Cyan
  O: '#FACC15', // Yellow
  T: '#C084FC', // Purple
  S: '#22C55E', // Green
  Z: '#EF4444', // Red
  J: '#3B82F6', // Blue
  L: '#F97316', // Orange
  G: '#64748B', // Garbage Slate
};

// Base rotation 0 matrices (4x4 for I/O, 3x3 for T/S/Z/J/L)
const BASE_MATRICES: Record<TetrominoId, number[][]> = {
  I: [
    [0, 0, 0, 0],
    [1, 1, 1, 1],
    [0, 0, 0, 0],
    [0, 0, 0, 0],
  ],
  O: [
    [0, 1, 1, 0],
    [0, 1, 1, 0],
    [0, 0, 0, 0],
    [0, 0, 0, 0],
  ],
  T: [
    [0, 1, 0],
    [1, 1, 1],
    [0, 0, 0],
  ],
  S: [
    [0, 1, 1],
    [1, 1, 0],
    [0, 0, 0],
  ],
  Z: [
    [1, 1, 0],
    [0, 1, 1],
    [0, 0, 0],
  ],
  J: [
    [1, 0, 0],
    [1, 1, 1],
    [0, 0, 0],
  ],
  L: [
    [0, 0, 1],
    [1, 1, 1],
    [0, 0, 0],
  ],
};

function rotateMatrixCW(mat: number[][]): number[][] {
  const n = mat.length;
  const res: number[][] = Array.from({ length: n }, () => Array(n).fill(0));
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      res[c][n - 1 - r] = mat[r][c];
    }
  }
  return res;
}

const ROTATED_CELLS: Record<TetrominoId, Array<Array<[number, number]>>> = (() => {
  const out = {} as Record<TetrominoId, Array<Array<[number, number]>>>;
  for (const id of ALL_PIECES) {
    const rotations: Array<Array<[number, number]>> = [];
    let mat = BASE_MATRICES[id];
    for (let r = 0; r < 4; r++) {
      const cells: Array<[number, number]> = [];
      for (let row = 0; row < mat.length; row++) {
        for (let col = 0; col < mat[row].length; col++) {
          if (mat[row][col]) {
            cells.push([col, row]);
          }
        }
      }
      rotations.push(cells);
      mat = id === 'O' ? mat : rotateMatrixCW(mat);
    }
    out[id] = rotations;
  }
  return out;
})();

export function getShapeCells(
  type: TetrominoId,
  rotation: number
): Array<[number, number]> {
  const idx = ((rotation % 4) + 4) % 4;
  return ROTATED_CELLS[type][idx];
}

function createEmptyBoard(): TetrisCell[][] {
  return Array.from({ length: TETRIS_ROWS }, () =>
    Array<TetrisCell>(TETRIS_COLS).fill(null)
  );
}

function generateShuffledBag(): TetrominoId[] {
  const bag = [...ALL_PIECES];
  for (let i = bag.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [bag[i], bag[j]] = [bag[j], bag[i]];
  }
  return bag;
}

function ensureBag(bag: TetrominoId[], minIndex: number): void {
  while (bag.length <= minIndex + 7) {
    bag.push(...generateShuffledBag());
  }
}

function createPlayerState(bag: TetrominoId[]): TetrisPlayerState {
  ensureBag(bag, 2);
  const firstType = bag[0];
  const nextType = bag[1];
  return {
    board: createEmptyBoard(),
    active: {
      type: firstType,
      rotation: 0,
      x: 3,
      y: 0,
    },
    next: nextType,
    bagIndex: 2,
    dropAcc: 0,
    lockTimer: 0,
    lockResets: 0,
    dasDir: 0,
    dasTimer: 0,
    arrTimer: 0,
    softDropAcc: 0,
    pendingGarbage: 0,
    linesCleared: 0,
    combo: 0,
    flashRows: [],
    flashTimer: 0,
    toppedOut: false,
    cpuPlan: null,
  };
}

export function createTetrisDuelState(): TetrisDuelState {
  const bag: TetrominoId[] = [];
  ensureBag(bag, 14);
  return {
    phase: 'ENTERING',
    transitionProgress: 0,
    phaseTimer: 0,
    bag,
    elapsed: 0,
    level: 1,
    pressureTimer: 13.0,
    winner: null,
    p1: createPlayerState(bag),
    p2: createPlayerState(bag),
  };
}

export function collides(
  board: TetrisCell[][],
  type: TetrominoId,
  rotation: number,
  x: number,
  y: number
): boolean {
  const cells = getShapeCells(type, rotation);
  for (const [dx, dy] of cells) {
    const cx = x + dx;
    const cy = y + dy;
    if (cx < 0 || cx >= TETRIS_COLS || cy >= TETRIS_ROWS) {
      return true;
    }
    if (cy >= 0 && board[cy][cx] !== null) {
      return true;
    }
  }
  return false;
}

export function getGhostY(
  board: TetrisCell[][],
  piece: TetrisActivePiece
): number {
  let gy = piece.y;
  while (!collides(board, piece.type, piece.rotation, piece.x, gy + 1)) {
    gy++;
  }
  return gy;
}

function tryMove(
  player: TetrisPlayerState,
  dx: number,
  dy: number
): boolean {
  if (!player.active) return false;
  const nx = player.active.x + dx;
  const ny = player.active.y + dy;
  if (!collides(player.board, player.active.type, player.active.rotation, nx, ny)) {
    player.active.x = nx;
    player.active.y = ny;
    if (dy === 0 && player.lockTimer > 0 && player.lockResets < 8) {
      player.lockTimer = 0;
      player.lockResets++;
    }
    return true;
  }
  return false;
}

function tryRotate(player: TetrisPlayerState, dir: 1 | -1 = 1): boolean {
  if (!player.active) return false;
  if (player.active.type === 'O') return true;
  const nextRot = (player.active.rotation + dir + 4) % 4;
  const kicks =
    player.active.type === 'I'
      ? [
          [0, 0],
          [-1, 0],
          [1, 0],
          [-2, 0],
          [2, 0],
          [0, -1],
        ]
      : [
          [0, 0],
          [-1, 0],
          [1, 0],
          [0, -1],
          [-1, -1],
          [1, -1],
        ];

  for (const [kx, ky] of kicks) {
    const nx = player.active.x + kx;
    const ny = player.active.y + ky;
    if (!collides(player.board, player.active.type, nextRot, nx, ny)) {
      player.active.rotation = nextRot;
      player.active.x = nx;
      player.active.y = ny;
      if (player.lockTimer > 0 && player.lockResets < 8) {
        player.lockTimer = 0;
        player.lockResets++;
      }
      return true;
    }
  }
  return false;
}

function addGarbageRows(
  player: TetrisPlayerState,
  count: number,
  silent: boolean
): void {
  if (count <= 0 || player.toppedOut) return;
  const gapCol = Math.floor(Math.random() * TETRIS_COLS);

  for (let i = 0; i < count; i++) {
    // Check if top row already has blocks -> top out
    if (player.board[0].some((c) => c !== null)) {
      player.toppedOut = true;
      break;
    }
    player.board.shift();
    const row: TetrisCell[] = Array<TetrisCell>(TETRIS_COLS).fill('G');
    // Slightly vary gap occasionally on multi-row attacks for spicy pressure
    const col = i > 0 && Math.random() < 0.35 ? Math.floor(Math.random() * TETRIS_COLS) : gapCol;
    row[col] = null;
    player.board.push(row);

    // Push active piece up if overlapping newly risen stack
    if (
      player.active &&
      collides(
        player.board,
        player.active.type,
        player.active.rotation,
        player.active.x,
        player.active.y
      )
    ) {
      player.active.y -= 1;
      if (
        collides(
          player.board,
          player.active.type,
          player.active.rotation,
          player.active.x,
          player.active.y
        )
      ) {
        player.toppedOut = true;
      }
    }
  }

  // Recompute CPU plan when board changes underneath
  player.cpuPlan = null;
  if (!silent && !player.toppedOut) {
    soundFX.playTetrisGarbage();
  }
}

function spawnNextPiece(
  player: TetrisPlayerState,
  bag: TetrominoId[]
): void {
  ensureBag(bag, player.bagIndex + 2);
  const type = player.next;
  player.next = bag[player.bagIndex];
  player.bagIndex += 1;

  const spawnPiece: TetrisActivePiece = {
    type,
    rotation: 0,
    x: 3,
    y: 0,
  };

  if (collides(player.board, spawnPiece.type, 0, spawnPiece.x, spawnPiece.y)) {
    player.active = null;
    player.toppedOut = true;
    return;
  }

  player.active = spawnPiece;
  player.dropAcc = 0;
  player.lockTimer = 0;
  player.lockResets = 0;
  player.cpuPlan = null;
}

function lockPieceAndResolve(
  player: TetrisPlayerState,
  opponent: TetrisPlayerState,
  bag: TetrominoId[],
  silent: boolean
): void {
  if (!player.active) return;
  const { type, rotation, x, y } = player.active;
  const cells = getShapeCells(type, rotation);

  let lockedAboveTop = false;
  for (const [dx, dy] of cells) {
    const cx = x + dx;
    const cy = y + dy;
    if (cy < 0) {
      lockedAboveTop = true;
    } else if (cy < TETRIS_ROWS && cx >= 0 && cx < TETRIS_COLS) {
      player.board[cy][cx] = type;
    }
  }

  player.active = null;

  if (lockedAboveTop) {
    player.toppedOut = true;
    return;
  }

  // Detect full rows
  const fullRows: number[] = [];
  for (let r = 0; r < TETRIS_ROWS; r++) {
    if (player.board[r].every((cell) => cell !== null)) {
      fullRows.push(r);
    }
  }

  if (fullRows.length > 0) {
    player.flashRows = fullRows;
    player.flashTimer = 0.16;
    player.combo += 1;
    player.linesCleared += fullRows.length;

    let attack = 0;
    if (fullRows.length === 2) attack = 1;
    else if (fullRows.length === 3) attack = 2;
    else if (fullRows.length >= 4) attack = 4;

    if (player.combo >= 2) {
      attack += 1;
    }

    // Cancel own pending garbage first, then send remainder to opponent!
    if (attack > 0) {
      if (player.pendingGarbage > 0) {
        const canceled = Math.min(player.pendingGarbage, attack);
        player.pendingGarbage -= canceled;
        attack -= canceled;
      }
      if (attack > 0 && !opponent.toppedOut) {
        opponent.pendingGarbage += attack;
      }
    }

    if (!silent) {
      soundFX.playTetrisLineClear(fullRows.length);
    }
  } else {
    player.combo = 0;
    // Apply pending garbage on non-clearing lock
    if (player.pendingGarbage > 0) {
      const toApply = Math.min(4, player.pendingGarbage);
      player.pendingGarbage -= toApply;
      addGarbageRows(player, toApply, silent);
    }
    if (!player.toppedOut) {
      spawnNextPiece(player, bag);
    }
  }
}

// ==========================================
// Heuristic Tetris AI for Challenging CPU
// ==========================================
function evaluateBoard(board: TetrisCell[][], linesCleared: number): number {
  const heights = Array<number>(TETRIS_COLS).fill(0);
  let holes = 0;

  for (let c = 0; c < TETRIS_COLS; c++) {
    let seenBlock = false;
    for (let r = 0; r < TETRIS_ROWS; r++) {
      if (board[r][c] !== null) {
        if (!seenBlock) {
          heights[c] = TETRIS_ROWS - r;
          seenBlock = true;
        }
      } else if (seenBlock) {
        holes++;
      }
    }
  }

  let aggregateHeight = 0;
  let maxHeight = 0;
  let bumpiness = 0;
  for (let c = 0; c < TETRIS_COLS; c++) {
    aggregateHeight += heights[c];
    if (heights[c] > maxHeight) maxHeight = heights[c];
    if (c > 0) {
      bumpiness += Math.abs(heights[c] - heights[c - 1]);
    }
  }

  const lineBonus = [0, 3.6, 8.8, 16.0, 28.0][Math.min(4, linesCleared)];
  const dangerPenalty = maxHeight > 11 ? (maxHeight - 11) * 0.75 : 0;

  return (
    lineBonus -
    0.54 * aggregateHeight -
    4.3 * holes -
    0.36 * bumpiness -
    dangerPenalty
  );
}

function computeCpuPlan(
  player: TetrisPlayerState,
  difficulty: Difficulty
): { targetX: number; targetRot: number; stepTimer: number } | null {
  const active = player.active;
  if (!active) return null;

  const candidates: Array<{ x: number; rot: number; score: number }> = [];
  const maxRots = active.type === 'O' ? 1 : 4;

  for (let rot = 0; rot < maxRots; rot++) {
    for (let x = -2; x < TETRIS_COLS; x++) {
      if (collides(player.board, active.type, rot, x, 0)) continue;

      let y = 0;
      while (!collides(player.board, active.type, rot, x, y + 1)) {
        y++;
      }

      // Clone board and stamp piece
      const sim = player.board.map((row) => row.slice());
      const cells = getShapeCells(active.type, rot);
      let valid = true;
      for (const [dx, dy] of cells) {
        const cx = x + dx;
        const cy = y + dy;
        if (cy < 0 || cy >= TETRIS_ROWS || cx < 0 || cx >= TETRIS_COLS) {
          valid = false;
          break;
        }
        sim[cy][cx] = active.type;
      }
      if (!valid) continue;

      let cleared = 0;
      const compacted: TetrisCell[][] = [];
      for (let r = 0; r < TETRIS_ROWS; r++) {
        if (sim[r].every((c) => c !== null)) {
          cleared++;
        } else {
          compacted.push(sim[r]);
        }
      }
      while (compacted.length < TETRIS_ROWS) {
        compacted.unshift(Array<TetrisCell>(TETRIS_COLS).fill(null));
      }

      const score = evaluateBoard(compacted, cleared);
      candidates.push({ x, rot, score });
    }
  }

  if (candidates.length === 0) return null;
  candidates.sort((a, b) => b.score - a.score);

  let chosen = candidates[0];
  if (difficulty === 'CASUAL' && candidates.length > 2 && Math.random() < 0.45) {
    chosen = candidates[Math.floor(Math.random() * Math.min(4, candidates.length))];
  } else if (difficulty === 'TACTICAL' && candidates.length > 2 && Math.random() < 0.22) {
    chosen = candidates[Math.floor(Math.random() * Math.min(3, candidates.length))];
  }

  const initialDelay =
    difficulty === 'CASUAL' ? 0.24 : difficulty === 'TACTICAL' ? 0.16 : 0.045;

  return {
    targetX: chosen.x,
    targetRot: chosen.rot,
    stepTimer: initialDelay,
  };
}

function stepCpuPlayer(
  player: TetrisPlayerState,
  opponent: TetrisPlayerState,
  bag: TetrominoId[],
  difficulty: Difficulty,
  dt: number,
  silent: boolean
): void {
  if (player.toppedOut || player.flashTimer > 0 || !player.active) return;

  if (!player.cpuPlan) {
    player.cpuPlan = computeCpuPlan(player, difficulty);
  }

  const plan = player.cpuPlan;
  if (!plan) return;

  plan.stepTimer -= dt;
  const moveInterval =
    difficulty === 'CASUAL' ? 0.23 : difficulty === 'TACTICAL' ? 0.145 : 0.048;
  const dropStepInterval =
    difficulty === 'CASUAL' ? 0.16 : 0.05;

  if (plan.stepTimer <= 0) {
    if (player.active.rotation !== plan.targetRot) {
      plan.stepTimer = moveInterval;
      if (!tryRotate(player, 1)) {
        plan.targetRot = player.active.rotation;
      }
    } else if (player.active.x < plan.targetX) {
      plan.stepTimer = moveInterval;
      if (!tryMove(player, 1, 0)) {
        plan.targetX = player.active.x;
      }
    } else if (player.active.x > plan.targetX) {
      plan.stepTimer = moveInterval;
      if (!tryMove(player, -1, 0)) {
        plan.targetX = player.active.x;
      }
    } else {
      // Aligned! Only UNBEATABLE teleports with instant hard-drop;
      // CASUAL and TACTICAL descend visibly step-by-step.
      if (difficulty === 'UNBEATABLE') {
        plan.stepTimer = moveInterval;
        player.active.y = getGhostY(player.board, player.active);
        lockPieceAndResolve(player, opponent, bag, silent);
      } else {
        plan.stepTimer = dropStepInterval;
        if (!tryMove(player, 0, 1)) {
          lockPieceAndResolve(player, opponent, bag, silent);
        }
      }
    }
  }
}

interface PlayerTetrisControls {
  left: boolean;
  right: boolean;
  rotate: boolean;
  softDrop: boolean;
  hardDrop: boolean;
}

function stepHumanPlayer(
  player: TetrisPlayerState,
  opponent: TetrisPlayerState,
  bag: TetrominoId[],
  controls: PlayerTetrisControls,
  dropInterval: number,
  dt: number,
  silent: boolean
): void {
  if (player.toppedOut) return;

  // Finish line-clear flash animation before spawning next piece
  if (player.flashTimer > 0) {
    player.flashTimer = Math.max(0, player.flashTimer - dt);
    if (player.flashTimer === 0 && player.flashRows.length > 0) {
      const clearSet = new Set(player.flashRows);
      const remaining = player.board.filter((_, idx) => !clearSet.has(idx));
      while (remaining.length < TETRIS_ROWS) {
        remaining.unshift(Array<TetrisCell>(TETRIS_COLS).fill(null));
      }
      player.board = remaining;
      player.flashRows = [];

      if (player.pendingGarbage > 0) {
        const toApply = Math.min(4, player.pendingGarbage);
        player.pendingGarbage -= toApply;
        addGarbageRows(player, toApply, silent);
      }
      if (!player.toppedOut) {
        spawnNextPiece(player, bag);
      }
    }
    return;
  }

  if (!player.active) return;

  // Rotation (edge-triggered)
  if (controls.rotate) {
    if (tryRotate(player, 1) && !silent) {
      soundFX.playTetrisRotate();
    }
  }

  // Horizontal DAS / ARR
  const dir: -1 | 0 | 1 =
    controls.left && !controls.right ? -1 : controls.right && !controls.left ? 1 : 0;

  if (dir === 0) {
    player.dasDir = 0;
    player.dasTimer = 0;
    player.arrTimer = 0;
  } else if (dir !== player.dasDir) {
    player.dasDir = dir;
    player.dasTimer = 0.105; // Snappy DAS delay
    player.arrTimer = 0;
    if (tryMove(player, dir, 0) && !silent) {
      soundFX.playTetrisMove();
    }
  } else {
    player.dasTimer -= dt;
    if (player.dasTimer <= 0) {
      player.arrTimer -= dt;
      if (player.arrTimer <= 0) {
        player.arrTimer = 0.028; // Fast ARR repeat
        if (tryMove(player, dir, 0) && !silent) {
          soundFX.playTetrisMove();
        }
      }
    }
  }

  // Hard Drop (edge-triggered)
  if (controls.hardDrop) {
    player.active.y = getGhostY(player.board, player.active);
    if (!silent) soundFX.playTetrisHardDrop();
    lockPieceAndResolve(player, opponent, bag, silent);
    return;
  }

  // Gravity & Soft Drop
  if (controls.softDrop) {
    player.softDropAcc += dt;
    const softInterval = Math.min(0.045, dropInterval * 0.16);
    while (player.softDropAcc >= softInterval) {
      player.softDropAcc -= softInterval;
      if (!tryMove(player, 0, 1)) {
        break;
      } else {
        player.dropAcc = 0;
      }
    }
  } else {
    player.softDropAcc = 0;
  }

  player.dropAcc += dt;
  while (player.dropAcc >= dropInterval) {
    player.dropAcc -= dropInterval;
    if (tryMove(player, 0, 1)) {
      player.lockTimer = 0;
    } else {
      break;
    }
  }

  // Lock Delay when resting on stack/floor
  if (
    player.active &&
    collides(
      player.board,
      player.active.type,
      player.active.rotation,
      player.active.x,
      player.active.y + 1
    )
  ) {
    player.lockTimer += dt;
    if (player.lockTimer >= 0.45) {
      lockPieceAndResolve(player, opponent, bag, silent);
    }
  } else {
    player.lockTimer = 0;
  }
}

export function stepTetrisDuel(
  duel: TetrisDuelState,
  config: GameConfig,
  input: InputState,
  dt: number,
  silent: boolean
): { completed: boolean; winner: 1 | 2 | null } {
  const ENTER_DURATION = 1.05;
  const RESULT_DURATION = 1.7;
  const EXIT_DURATION = 0.65;

  if (duel.phase === 'ENTERING') {
    duel.phaseTimer += dt;
    duel.transitionProgress = Math.min(1, duel.phaseTimer / ENTER_DURATION);
    if (duel.phaseTimer >= ENTER_DURATION) {
      duel.phase = 'PLAYING';
      duel.phaseTimer = 0;
      duel.transitionProgress = 1;
    }
    return { completed: false, winner: null };
  }

  if (duel.phase === 'RESULT') {
    duel.phaseTimer += dt;
    if (duel.phaseTimer >= RESULT_DURATION) {
      duel.phase = 'EXITING';
      duel.phaseTimer = 0;
    }
    return { completed: false, winner: duel.winner };
  }

  if (duel.phase === 'EXITING') {
    duel.phaseTimer += dt;
    duel.transitionProgress = Math.max(0, 1 - duel.phaseTimer / EXIT_DURATION);
    if (duel.phaseTimer >= EXIT_DURATION) {
      return { completed: true, winner: duel.winner };
    }
    return { completed: false, winner: duel.winner };
  }

  // PLAYING phase
  duel.elapsed += dt;
  duel.level = 1 + Math.floor(duel.elapsed / 11);
  const dropInterval = Math.max(0.085, 0.62 * Math.pow(0.84, duel.level - 1));

  // Rising survival pressure pushes 1 garbage row to both players periodically
  duel.pressureTimer -= dt;
  if (duel.pressureTimer <= 0) {
    const nextInterval = Math.max(7.0, 12.5 - (duel.level - 1) * 0.65);
    duel.pressureTimer = nextInterval;
    addGarbageRows(duel.p1, 1, silent);
    addGarbageRows(duel.p2, 1, true); // play garbage sound once
  }

  // Handle flash timer for CPU player too
  if (duel.p2.flashTimer > 0 && (config.mode === 'CPU' || config.mode === 'SURVIVAL')) {
    duel.p2.flashTimer = Math.max(0, duel.p2.flashTimer - dt);
    if (duel.p2.flashTimer === 0 && duel.p2.flashRows.length > 0) {
      const clearSet = new Set(duel.p2.flashRows);
      const remaining = duel.p2.board.filter((_, idx) => !clearSet.has(idx));
      while (remaining.length < TETRIS_ROWS) {
        remaining.unshift(Array<TetrisCell>(TETRIS_COLS).fill(null));
      }
      duel.p2.board = remaining;
      duel.p2.flashRows = [];
      if (duel.p2.pendingGarbage > 0) {
        const toApply = Math.min(4, duel.p2.pendingGarbage);
        duel.p2.pendingGarbage -= toApply;
        addGarbageRows(duel.p2, toApply, true);
      }
      if (!duel.p2.toppedOut) {
        spawnNextPiece(duel.p2, duel.bag);
      }
    }
  }

  // Player 1 (Always Human)
  stepHumanPlayer(
    duel.p1,
    duel.p2,
    duel.bag,
    {
      left: Boolean(input.p1Left),
      right: Boolean(input.p1Right),
      rotate: Boolean(input.p1Rotate),
      softDrop: Boolean(input.p1SoftDrop),
      hardDrop: Boolean(input.p1HardDrop),
    },
    dropInterval,
    dt,
    silent
  );

  // Player 2 (CPU or Human 2P / Online Guest)
  if (config.mode === 'CPU' || config.mode === 'SURVIVAL') {
    const cpuDiff: Difficulty = config.mode === 'SURVIVAL' ? 'TACTICAL' : config.difficulty;
    if (!duel.p2.toppedOut && duel.p2.flashTimer <= 0 && duel.p2.active) {
      // Gravity for CPU too
      duel.p2.dropAcc += dt;
      while (duel.p2.dropAcc >= dropInterval) {
        duel.p2.dropAcc -= dropInterval;
        if (!tryMove(duel.p2, 0, 1)) {
          lockPieceAndResolve(duel.p2, duel.p1, duel.bag, true);
          break;
        }
      }
      stepCpuPlayer(duel.p2, duel.p1, duel.bag, cpuDiff, dt, true);
    }
  } else {
    stepHumanPlayer(
      duel.p2,
      duel.p1,
      duel.bag,
      {
        left: Boolean(input.p2Left),
        right: Boolean(input.p2Right),
        rotate: Boolean(input.p2Rotate),
        softDrop: Boolean(input.p2SoftDrop),
        hardDrop: Boolean(input.p2HardDrop),
      },
      dropInterval,
      dt,
      silent
    );
  }

  // Check Top-Out Winner
  if (duel.p1.toppedOut || duel.p2.toppedOut) {
    let winner: 1 | 2;
    if (duel.p1.toppedOut && duel.p2.toppedOut) {
      winner = duel.p1.linesCleared >= duel.p2.linesCleared ? 1 : 2;
    } else {
      winner = duel.p1.toppedOut ? 2 : 1;
    }
    duel.winner = winner;
    duel.phase = 'RESULT';
    duel.phaseTimer = 0;
    if (!silent) {
      soundFX.stopTetrisMusic();
      soundFX.playTetrisTopOut();
    }
  }

  return { completed: false, winner: duel.winner };
}

function snapshotPlayer(p: TetrisPlayerState) {
  return {
    board: p.board.map((r) => r.slice()),
    active: p.active ? { ...p.active } : null,
    next: p.next,
    pendingGarbage: p.pendingGarbage,
    linesCleared: p.linesCleared,
    combo: p.combo,
    flashRows: p.flashRows.slice(),
    toppedOut: p.toppedOut,
  };
}

export function extractTetrisSnapshot(duel: TetrisDuelState): TetrisDuelSnapshot {
  return {
    phase: duel.phase,
    transitionProgress: duel.transitionProgress,
    phaseTimer: duel.phaseTimer,
    elapsed: duel.elapsed,
    level: duel.level,
    pressureTimer: duel.pressureTimer,
    winner: duel.winner,
    p1: snapshotPlayer(duel.p1),
    p2: snapshotPlayer(duel.p2),
  };
}

function hydratePlayer(snap: TetrisDuelSnapshot['p1']): TetrisPlayerState {
  return {
    board: snap.board.map((r) => r.slice()),
    active: snap.active ? { ...snap.active } : null,
    next: snap.next,
    bagIndex: 0,
    dropAcc: 0,
    lockTimer: 0,
    lockResets: 0,
    dasDir: 0,
    dasTimer: 0,
    arrTimer: 0,
    softDropAcc: 0,
    pendingGarbage: snap.pendingGarbage,
    linesCleared: snap.linesCleared,
    combo: snap.combo,
    flashRows: snap.flashRows.slice(),
    flashTimer: 0,
    toppedOut: snap.toppedOut,
    cpuPlan: null,
  };
}

export function applyTetrisSnapshot(snap: TetrisDuelSnapshot): TetrisDuelState {
  return {
    phase: snap.phase,
    transitionProgress: snap.transitionProgress,
    phaseTimer: snap.phaseTimer,
    bag: [],
    elapsed: snap.elapsed,
    level: snap.level,
    pressureTimer: snap.pressureTimer,
    winner: snap.winner,
    p1: hydratePlayer(snap.p1),
    p2: hydratePlayer(snap.p2),
  };
}
