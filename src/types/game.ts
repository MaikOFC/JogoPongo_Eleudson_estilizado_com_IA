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
  | 'PINBALL_ARENA';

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

export interface GuardianPet {
  active: boolean;
  x: number;
  y: number;
  holdingBallId: number | null;
  holdTimer: number; // Counts down from 1.5s to 0
  spitCooldown: number;
  aimOffsetY: number;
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

export interface PinballBumper {
  id: number;
  x: number;
  y: number;
  radius: number;
  hitFlash: number;
  color: string;
}

export interface PinballFlipper {
  pivotX: number;
  pivotY: number;
  length: number;
  restAngle: number;
  activeAngle: number;
  currentAngle: number;
  angularVelocity: number;
  isPressed: boolean;
  side: 1 | 2;
}

export type PinballPhase = 'NONE' | 'ENTERING' | 'ACTIVE' | 'EXITING';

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
  pinballPhase: PinballPhase;
  pinballTransition: number; // 0 to 1
  pinballTimer: number;
  pinballBumpers: PinballBumper[];
  flippers: {
    p1Left: PinballFlipper;
    p1Right: PinballFlipper;
    p2Left: PinballFlipper;
    p2Right: PinballFlipper;
  };
}

export interface InputState {
  p1Up: boolean;
  p1Down: boolean;
  p1Smash: boolean;
  p1FlipLeft: boolean;
  p1FlipRight: boolean;
  p2Up: boolean;
  p2Down: boolean;
  p2Smash: boolean;
  p2FlipLeft: boolean;
  p2FlipRight: boolean;
  pointerY: number | null;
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
  pinballPhase: PinballPhase;
  pinballTransition: number;
  pinballTimer: number;
  pinballBumpers: Array<{
    id: number;
    x: number;
    y: number;
    radius: number;
    hitFlash: number;
    color: string;
  }>;
  flipperAngles: {
    p1Left: number;
    p1Right: number;
    p2Left: number;
    p2Right: number;
  };
}

export type OnlinePacket =
  | { type: 'CONFIG_SYNC'; config: Pick<GameConfig, 'pointsToWin' | 'powerUpsEnabled' | 'theme'> }
  | {
      type: 'GUEST_INPUT';
      up: boolean;
      down: boolean;
      smash: boolean;
      flipLeft: boolean;
      flipRight: boolean;
    }
  | { type: 'SNAPSHOT'; snapshot: WorldSnapshot; gameState: GameState }
  | { type: 'CONTROL'; action: 'START' | 'PAUSE' | 'RESUME' | 'RESTART' | 'EXIT' }
  | { type: 'PING'; ts: number }
  | { type: 'PONG'; ts: number };
