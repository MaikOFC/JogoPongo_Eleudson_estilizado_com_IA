export type GameState = 'TITLE_MENU' | 'PLAYING' | 'PAUSED' | 'GAME_OVER';

export type GameMode = 'CPU' | 'LOCAL_2P' | 'SURVIVAL' | 'ONLINE_P2P';

export type Difficulty = 'CASUAL' | 'TACTICAL' | 'UNBEATABLE';

export type VisualTheme = 'ARCADE' | 'TUI_CLASSIC';

export type ActiveTab = 'ARENA' | 'REGRAS' | 'HISTORICO' | 'CODIGO';

export type GamepadMode = 'AUTO' | 'SPLIT_1P_2P' | 'DUAL_CONTROLLERS';

export type OnlineRole = 'HOST' | 'GUEST';

export type OnlineStatus =
  | 'IDLE'
  | 'CONNECTING'
  | 'WAITING_OPPONENT'
  | 'CONNECTED'
  | 'DISCONNECTED'
  | 'ERROR';

export type PowerUpType =
  | 'EXPAND_PADDLE'
  | 'MULTI_BALL'
  | 'SHIELD'
  | 'TURBO_BALL'
  | 'GUARDIAN_PET'
  | 'FROG_PET'
  | 'WALL_PET'
  | 'TETRIS_DUEL'
  | 'PINBALL_MODE'
  | 'PACMAN_DUEL';

export type SpecialTestMode =
  | 'PINBALL_MODE'
  | 'TETRIS_DUEL'
  | 'PACMAN_DUEL'
  | 'ALL_POWERUPS';

export type TetrominoId = 'I' | 'O' | 'T' | 'S' | 'Z' | 'J' | 'L';

export type TetrisCell = TetrominoId | 'G' | null;

export interface TetrisActivePiece {
  type: TetrominoId;
  rotation: number;
  x: number;
  y: number;
}

export interface TetrisPlayerState {
  board: TetrisCell[][];
  active: TetrisActivePiece | null;
  next: TetrominoId;
  bagIndex: number;
  dropAcc: number;
  lockTimer: number;
  lockResets: number;
  dasDir: -1 | 0 | 1;
  dasTimer: number;
  arrTimer: number;
  softDropAcc: number;
  pendingGarbage: number;
  linesCleared: number;
  combo: number;
  flashRows: number[];
  flashTimer: number;
  toppedOut: boolean;
  cpuPlan: {
    targetX: number;
    targetRot: number;
    stepTimer: number;
  } | null;
}

export interface TetrisDuelState {
  phase: 'ENTERING' | 'PLAYING' | 'RESULT' | 'EXITING';
  transitionProgress: number; // 0 to 1
  phaseTimer: number;
  bag: TetrominoId[];
  elapsed: number;
  level: number;
  pressureTimer: number;
  winner: 1 | 2 | null;
  p1: TetrisPlayerState;
  p2: TetrisPlayerState;
}

export interface PinballBumper {
  id: number;
  x: number;
  y: number;
  radius: number;
  color: string;
  hitFlash: number;
}

export interface PinballTriangleObstacle {
  id: number;
  points: Array<{ x: number; y: number }>;
  color: string;
  kickFaceEdge: 0 | 1 | 2;
  hitFlash: number;
}

export interface PinballDiamondObstacle {
  id: number;
  x: number;
  y: number;
  rx: number;
  ry: number;
  color: string;
  hitFlash: number;
}

export interface PinballFunnelRail {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  thickness: number;
  color: string;
  hitFlash: number;
}

export interface PinballFlipper {
  side: 1 | 2;
  slot: 'TOP' | 'BOTTOM';
  pivotX: number;
  pivotY: number;
  length: number;
  restAngle: number;
  activeAngle: number;
  angle: number;
  angularVel: number;
  active: boolean;
  pulseTimer: number;
  flash: number;
}

export interface PinballModeState {
  phase: 'ENTERING' | 'PLAYING' | 'RESULT' | 'EXITING';
  transitionProgress: number;
  phaseTimer: number;
  timeRemaining: number;
  suddenDeath: boolean;
  score1: number;
  score2: number;
  railX1: number;
  railX2: number;
  holeTopY: number;
  holeBottomY: number;
  ballSide: 1 | 2 | null;
  gravityFlipTimer: number;
  gravityFlipDir: -1 | 1;
  gravityFlipY: number;
  flipCooldown: number;
  bumpers: PinballBumper[];
  triangles: PinballTriangleObstacle[];
  diamonds: PinballDiamondObstacle[];
  funnels: PinballFunnelRail[];
  flippers: PinballFlipper[];
  winner: 1 | 2 | null;
}

export type MazeDirection = 'UP' | 'DOWN' | 'LEFT' | 'RIGHT' | 'NONE';

export interface PacManActor {
  x: number; // in tile coordinates (0..24)
  y: number; // in tile coordinates (0..16)
  dir: MazeDirection;
  desiredDir: MazeDirection;
  facingDir?: MazeDirection;
  chompPhase: number;
}

export interface PacManDuelState {
  phase: 'ENTERING' | 'PLAYING' | 'RESULT' | 'EXITING';
  transitionProgress: number;
  phaseTimer: number;
  elapsed: number;
  pellets: boolean[][]; // 17x25
  totalPellets: number;
  pelletsEaten: number;
  pacman: PacManActor;
  ghost: PacManActor;
  ghostBoostTimer: number;
  lightning: { col: number; row: number } | null;
  lightningRespawnTimer: number;
  lightningPulse: number;
  winner: 1 | 2 | null;
}

export type Local2PInput = 'KEYBOARD' | 'GAMEPAD';

export interface GameConfig {
  mode: GameMode;
  difficulty: Difficulty;
  pointsToWin: 5 | 7 | 11;
  theme: VisualTheme;
  powerUpsEnabled: boolean;
  mouseControlP1: boolean;
  soundEnabled: boolean;
  soundVolume: number; // 0 to 1
  local2PInput: Local2PInput;
  gamepadMode: GamepadMode;
}

export type PetKind = 'CLASSIC' | 'FROG';

export interface GuardianPet {
  active: boolean;
  kind: PetKind;
  x: number;
  y: number;
  holdingBallId: number | null;
  holdTimer: number; // Counts down from 1.5s to 0
  spitCooldown: number;
  aimOffsetY: number;
}

export interface LilyPadObstacle {
  id: number;
  x: number;
  y: number;
  radius: number;
  angle: number;
  ttl: number;
  hitFlash: number;
}

export interface ConcreteWallBarrier {
  side: 1 | 2;
  x: number;
  y: number;
  width: number;
  height: number;
  timer: number;
  duration: number;
  hitFlash: number;
}

export interface PerimeterFireEffect {
  id: number;
  startSide: 1 | 2;
  progress: number; // 0 to 1
}

export interface ShieldPopupEffect {
  id: number;
  x: number;
  y: number;
  progress: number; // 0 to 1
}

export interface Paddle {
  x: number;
  y: number;
  width: number;
  height: number;
  baseHeight: number;
  vy: number;
  smashCharge: number; // 0 to 100
  smashActiveTimer: number;
  expandTimer: number;
  hasShield: boolean;
  hitFlash: number;
  pet: GuardianPet;
}

export interface Ball {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  speed: number;
  lastHitBy: 1 | 2 | null;
  isTurbo: boolean;
  isSmash: boolean;
  heldByPet: 1 | 2 | null;
  trail: Array<{ x: number; y: number }>;
}

export interface PowerUpOrb {
  id: number;
  type: PowerUpType;
  x: number;
  y: number;
  radius: number;
  pulsePhase: number;
  ttl: number;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
}

export interface FloatingCallout {
  id: number;
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

export interface MatchStats {
  score1: number;
  score2: number;
  lives: number;
  survivalPoints: number;
  currentRally: number;
  bestRally: number;
  maxSpeedKmh: number;
  smashes1: number;
  smashes2: number;
  powerUpsCollected: number;
  elapsedSeconds: number;
}

export interface WorldState {
  p1: Paddle;
  p2: Paddle;
  balls: Ball[];
  orbs: PowerUpOrb[];
  particles: Particle[];
  callouts: FloatingCallout[];
  stats: MatchStats;
  serveTimer: number;
  serveDirection: 1 | -1;
  orbSpawnTimer: number;
  hitStopTimer: number;
  shakeTimer: number;
  shakeIntensity: number;
  winner: 1 | 2 | null;
  nextEntityId: number;
  lilyPads: LilyPadObstacle[];
  wallBarriers: ConcreteWallBarrier[];
  perimeterFires: PerimeterFireEffect[];
  shieldPopups: ShieldPopupEffect[];
  tetris: TetrisDuelState | null;
  tetrisTriggeredCount: number;
  pinball: PinballModeState | null;
  pinballTriggeredCount: number;
  pacman: PacManDuelState | null;
  pacmanTriggeredCount: number;
}

export interface InputState {
  p1Up: boolean;
  p1Down: boolean;
  p1Smash: boolean;
  p2Up: boolean;
  p2Down: boolean;
  p2Smash: boolean;
  pointerY: number | null;
  p1Left?: boolean;
  p1Right?: boolean;
  p1Rotate?: boolean;
  p1SoftDrop?: boolean;
  p1HardDrop?: boolean;
  p2Left?: boolean;
  p2Right?: boolean;
  p2Rotate?: boolean;
  p2SoftDrop?: boolean;
  p2HardDrop?: boolean;
}

export interface SavedMatchRecord {
  id: string;
  timestamp: number;
  mode: GameMode;
  difficulty: Difficulty;
  winnerLabel: string;
  score1: number;
  score2: number;
  survivalPoints: number;
  bestRally: number;
  maxSpeedKmh: number;
  durationSeconds: number;
}

export interface GamepadStatus {
  count: number;
  names: string[];
  effectiveMode: 'NONE' | 'SINGLE_P1' | 'SPLIT_1P_2P' | 'DUAL_CONTROLLERS';
}

export interface TetrisPlayerSnapshot {
  board: TetrisCell[][];
  active: TetrisActivePiece | null;
  next: TetrominoId;
  pendingGarbage: number;
  linesCleared: number;
  combo: number;
  flashRows: number[];
  toppedOut: boolean;
}

export interface TetrisDuelSnapshot {
  phase: TetrisDuelState['phase'];
  transitionProgress: number;
  phaseTimer: number;
  elapsed: number;
  level: number;
  pressureTimer: number;
  winner: 1 | 2 | null;
  p1: TetrisPlayerSnapshot;
  p2: TetrisPlayerSnapshot;
}

export interface PinballModeSnapshot {
  phase: PinballModeState['phase'];
  transitionProgress: number;
  timeRemaining: number;
  suddenDeath: boolean;
  score1: number;
  score2: number;
  ballSide: 1 | 2 | null;
  gravityFlipTimer: number;
  gravityFlipDir: -1 | 1;
  gravityFlipY: number;
  bumpersFlash: number[];
  trianglesFlash: number[];
  diamondsFlash: number[];
  funnelsFlash: number[];
  flippers: Array<{
    angle: number;
    active: boolean;
    flash: number;
  }>;
  winner: 1 | 2 | null;
}

export interface PacManDuelSnapshot {
  phase: PacManDuelState['phase'];
  transitionProgress: number;
  elapsed: number;
  pellets: boolean[][];
  totalPellets: number;
  pelletsEaten: number;
  pacman: PacManActor;
  ghost: PacManActor;
  ghostBoostTimer: number;
  lightning: { col: number; row: number } | null;
  lightningPulse: number;
  winner: 1 | 2 | null;
}

export interface WorldSnapshot {
  p1: {
    y: number;
    height: number;
    smashCharge: number;
    smashActiveTimer: number;
    hasShield: boolean;
    hitFlash: number;
    pet: GuardianPet;
  };
  p2: {
    y: number;
    height: number;
    smashCharge: number;
    smashActiveTimer: number;
    hasShield: boolean;
    hitFlash: number;
    pet: GuardianPet;
  };
  balls: Array<{
    id: number;
    x: number;
    y: number;
    vx: number;
    vy: number;
    isTurbo: boolean;
    isSmash: boolean;
    heldByPet: 1 | 2 | null;
  }>;
  orbs: Array<{
    id: number;
    type: PowerUpType;
    x: number;
    y: number;
    pulsePhase: number;
  }>;
  callouts: FloatingCallout[];
  stats: MatchStats;
  serveTimer: number;
  serveDirection: 1 | -1;
  shakeTimer: number;
  shakeIntensity: number;
  winner: 1 | 2 | null;
  lilyPads: LilyPadObstacle[];
  wallBarriers: ConcreteWallBarrier[];
  perimeterFires: PerimeterFireEffect[];
  shieldPopups: ShieldPopupEffect[];
  tetris: TetrisDuelSnapshot | null;
  pinball: PinballModeSnapshot | null;
  pacman: PacManDuelSnapshot | null;
}

export type OnlinePacket =
  | { type: 'CONFIG_SYNC'; config: Pick<GameConfig, 'pointsToWin' | 'powerUpsEnabled' | 'theme'> }
  | {
      type: 'GUEST_INPUT';
      up: boolean;
      down: boolean;
      smash: boolean;
      left?: boolean;
      right?: boolean;
      rotate?: boolean;
      softDrop?: boolean;
      hardDrop?: boolean;
    }
  | { type: 'SNAPSHOT'; snapshot: WorldSnapshot; gameState: GameState }
  | { type: 'CONTROL'; action: 'START' | 'PAUSE' | 'RESUME' | 'RESTART' | 'EXIT' }
  | { type: 'PING'; ts: number }
  | { type: 'PONG'; ts: number };
