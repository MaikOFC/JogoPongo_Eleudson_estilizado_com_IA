import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Gamepad2,
  Globe,
  Maximize2,
  Menu,
  Minimize2,
  Monitor,
  Pause,
  Play,
  RotateCcw,
  RotateCw,
  Terminal,
  Volume2,
  VolumeX,
  X,
  Zap,
} from 'lucide-react';
import {
  applyWorldSnapshot,
  COURT_HEIGHT,
  COURT_WIDTH,
  createInitialWorld,
  extractWorldSnapshot,
  stepWorld,
} from '../engine/pongEngine';
import { renderWorld } from '../engine/pongRenderer';
import {
  GameConfig,
  GameState,
  GamepadStatus,
  InputState,
  MatchStats,
  OnlineRole,
  OnlineStatus,
  SpecialTestMode,
  WorldSnapshot,
  WorldState,
} from '../types/game';
import { GamepadPrevEdgeState, pollGamepadInput } from '../utils/gamepad';
import { soundFX } from '../utils/sound';

interface GuestInputState {
  up: boolean;
  down: boolean;
  smash: boolean;
  left: boolean;
  right: boolean;
  rotate: boolean;
  softDrop: boolean;
  hardDrop: boolean;
}

interface GameCanvasViewProps {
  config: GameConfig;
  gameState: GameState;
  matchKey: number;
  testMode?: SpecialTestMode | null;
  onlineRole: OnlineRole;
  onlineStatus: OnlineStatus;
  onlineRoomCode: string;
  onlineLatencyMs: number | null;
  remoteGuestInputRef: React.MutableRefObject<GuestInputState>;
  pendingSnapshotRef: React.MutableRefObject<{
    snapshot: WorldSnapshot;
    gameState: GameState;
  } | null>;
  onChangeConfig: (patch: Partial<GameConfig>) => void;
  onSetGameState: (state: GameState) => void;
  onRestartMatch: () => void;
  onExitToMenu: () => void;
  onMatchComplete: (stats: MatchStats, winner: 1 | 2) => void;
  onSendSnapshot: (snapshot: WorldSnapshot, state: GameState) => void;
  onSendGuestInput: (
    up: boolean,
    down: boolean,
    smash: boolean,
    extra?: {
      left?: boolean;
      right?: boolean;
      rotate?: boolean;
      softDrop?: boolean;
      hardDrop?: boolean;
    }
  ) => void;
  onSendOnlineControl: (action: 'PAUSE' | 'RESUME' | 'RESTART' | 'EXIT') => void;
}

interface HudSnapshot {
  score1: number;
  score2: number;
  lives: number;
  survivalPoints: number;
  currentRally: number;
  bestRally: number;
  maxSpeedKmh: number;
  smashCharge1: number;
  smashCharge2: number;
  smashes1: number;
  smashes2: number;
  powerUpsCollected: number;
  elapsedSeconds: number;
  winner: 1 | 2 | null;
  p1PetHold: number;
  p2PetHold: number;
  tetrisActive: boolean;
  pinballActive: boolean;
  pacmanActive: boolean;
}

function buildSnapshot(world: WorldState): HudSnapshot {
  return {
    score1: world.stats.score1,
    score2: world.stats.score2,
    lives: world.stats.lives,
    survivalPoints: world.stats.survivalPoints,
    currentRally: world.stats.currentRally,
    bestRally: world.stats.bestRally,
    maxSpeedKmh: world.stats.maxSpeedKmh,
    smashCharge1: Math.round(world.p1.smashCharge),
    smashCharge2: Math.round(world.p2.smashCharge),
    smashes1: world.stats.smashes1,
    smashes2: world.stats.smashes2,
    powerUpsCollected: world.stats.powerUpsCollected,
    elapsedSeconds: world.stats.elapsedSeconds,
    winner: world.winner,
    p1PetHold: world.p1.pet.holdingBallId !== null ? world.p1.pet.holdTimer : 0,
    p2PetHold: world.p2.pet.holdingBallId !== null ? world.p2.pet.holdTimer : 0,
    tetrisActive: world.tetris !== null,
    pinballActive: world.pinball !== null,
    pacmanActive: world.pacman !== null,
  };
}

export function GameCanvasView({
  config,
  gameState,
  matchKey,
  testMode = null,
  onlineRole,
  onlineStatus,
  onlineRoomCode,
  onlineLatencyMs,
  remoteGuestInputRef,
  pendingSnapshotRef,
  onChangeConfig,
  onSetGameState,
  onRestartMatch,
  onExitToMenu,
  onMatchComplete,
  onSendSnapshot,
  onSendGuestInput,
  onSendOnlineControl,
}: GameCanvasViewProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const worldRef = useRef<WorldState>(createInitialWorld(config, testMode));
  const testModeRef = useRef<SpecialTestMode | null>(testMode);
  testModeRef.current = testMode;
  const keysRef = useRef<Set<string>>(new Set());
  const keySmashRef = useRef<{ p1: boolean; p2: boolean }>({ p1: false, p2: false });
  const keyRotateRef = useRef<{ p1: boolean; p2: boolean }>({ p1: false, p2: false });
  const padSmashHeldRef = useRef<GamepadPrevEdgeState>({
    p1: false,
    p2: false,
    p1Rot: false,
    p2Rot: false,
  });
  const pointerYRef = useRef<number | null>(null);
  const touchHoldRef = useRef<{
    up: boolean;
    down: boolean;
    left: boolean;
    right: boolean;
    smash: boolean;
    rotate: boolean;
  }>({
    up: false,
    down: false,
    left: false,
    right: false,
    smash: false,
    rotate: false,
  });

  const configRef = useRef(config);
  configRef.current = config;

  const gameStateRef = useRef(gameState);
  gameStateRef.current = gameState;

  const onlineRoleRef = useRef(onlineRole);
  onlineRoleRef.current = onlineRole;

  const reportedEndRef = useRef(false);

  const [hud, setHud] = useState<HudSnapshot>(() => buildSnapshot(worldRef.current));
  const [padStatus, setPadStatus] = useState<GamepadStatus>({
    count: 0,
    names: [],
    effectiveMode: 'NONE',
  });
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const drawerAutoPausedRef = useRef(false);

  useEffect(() => {
    const syncFullscreen = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', syncFullscreen);
    return () => document.removeEventListener('fullscreenchange', syncFullscreen);
  }, []);

  useEffect(() => {
    worldRef.current = createInitialWorld(configRef.current, testModeRef.current);
    reportedEndRef.current = false;
    pointerYRef.current = null;
    pendingSnapshotRef.current = null;
    soundFX.stopTetrisMusic();
    if (testModeRef.current === 'PINBALL_MODE') {
      soundFX.playPinballStart();
    } else if (testModeRef.current === 'TETRIS_DUEL') {
      soundFX.playTetrisIntro();
    } else if (testModeRef.current === 'PACMAN_DUEL') {
      soundFX.playPacManIntro();
    }
    setHud(buildSnapshot(worldRef.current));
  }, [matchKey, pendingSnapshotRef]);

  useEffect(() => {
    return () => {
      soundFX.stopTetrisMusic();
    };
  }, []);

  useEffect(() => {
    soundFX.setEnabled(config.soundEnabled);
    soundFX.setVolume(config.soundVolume);
  }, [config.soundEnabled, config.soundVolume]);

  useEffect(() => {
    if (gameState !== 'PLAYING') {
      soundFX.stopTetrisMusic();
    }
  }, [gameState]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const code = e.code;
      const relevant = [
        'KeyW',
        'KeyA',
        'KeyS',
        'KeyD',
        'KeyI',
        'KeyJ',
        'KeyK',
        'KeyL',
        'ArrowUp',
        'ArrowDown',
        'ArrowLeft',
        'ArrowRight',
        'Space',
        'Enter',
        'Escape',
        'KeyP',
      ];
      if (relevant.includes(code)) {
        if (
          code === 'ArrowUp' ||
          code === 'ArrowDown' ||
          code === 'ArrowLeft' ||
          code === 'ArrowRight' ||
          code === 'Space'
        ) {
          e.preventDefault();
        }
      }

      if (code === 'Escape' || code === 'KeyP') {
        const isOnlineGuest =
          configRef.current.mode === 'ONLINE_P2P' && onlineRoleRef.current === 'GUEST';
        if (isOnlineGuest) return;
        if (gameStateRef.current === 'PLAYING') {
          onSetGameState('PAUSED');
          if (configRef.current.mode === 'ONLINE_P2P') onSendOnlineControl('PAUSE');
        } else if (gameStateRef.current === 'PAUSED') {
          onSetGameState('PLAYING');
          if (configRef.current.mode === 'ONLINE_P2P') onSendOnlineControl('RESUME');
        }
        return;
      }

      if (code === 'KeyW' || code === 'KeyS' || code === 'ArrowUp' || code === 'ArrowDown') {
        pointerYRef.current = null;
      }

      if (!e.repeat) {
        if (code === 'Space') keySmashRef.current.p1 = true;
        if (code === 'Enter') keySmashRef.current.p2 = true;
        if (code === 'KeyW') keyRotateRef.current.p1 = true;
        if (code === 'ArrowUp' || code === 'KeyI') keyRotateRef.current.p2 = true;
      }
      keysRef.current.add(code);
    };

    const onKeyUp = (e: KeyboardEvent) => {
      keysRef.current.delete(e.code);
    };

    const onBlur = () => {
      keysRef.current.clear();
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [onSendOnlineControl, onSetGameState]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let lastTime = performance.now();
    let hudSyncAcc = 0;
    let netSyncAcc = 0;
    let lastGuestSent = { up: false, down: false, left: false, right: false };
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const tick = (now: number) => {
      const dt = (now - lastTime) / 1000;
      lastTime = now;

      const world = worldRef.current;
      const keys = keysRef.current;
      const cfg = configRef.current;
      const isOnline = cfg.mode === 'ONLINE_P2P';
      const isGuest = isOnline && onlineRoleRef.current === 'GUEST';

      const gp = pollGamepadInput(
        cfg.gamepadMode,
        cfg.mode,
        padSmashHeldRef.current,
        isGuest
      );

      if (isGuest) {
        // Guest polls local keyboard/gamepad/mouse-buttons and transmits to Host
        const gUp =
          keys.has('KeyW') ||
          keys.has('ArrowUp') ||
          keys.has('KeyI') ||
          touchHoldRef.current.up ||
          gp.p2Up;
        const gDown =
          keys.has('KeyS') ||
          keys.has('ArrowDown') ||
          keys.has('KeyK') ||
          touchHoldRef.current.down ||
          gp.p2Down;
        const gLeft =
          keys.has('KeyA') ||
          keys.has('ArrowLeft') ||
          keys.has('KeyJ') ||
          touchHoldRef.current.left ||
          gp.p2Left;
        const gRight =
          keys.has('KeyD') ||
          keys.has('ArrowRight') ||
          keys.has('KeyL') ||
          touchHoldRef.current.right ||
          gp.p2Right;
        const gRotate =
          keyRotateRef.current.p1 ||
          keyRotateRef.current.p2 ||
          touchHoldRef.current.rotate ||
          gp.p2Rotate;
        const gSmash =
          keySmashRef.current.p1 ||
          keySmashRef.current.p2 ||
          touchHoldRef.current.smash ||
          gp.p2Smash;

        keySmashRef.current.p1 = false;
        keySmashRef.current.p2 = false;
        keyRotateRef.current.p1 = false;
        keyRotateRef.current.p2 = false;
        touchHoldRef.current.smash = false;
        touchHoldRef.current.rotate = false;

        netSyncAcc += dt;
        const changed =
          gUp !== lastGuestSent.up ||
          gDown !== lastGuestSent.down ||
          gLeft !== lastGuestSent.left ||
          gRight !== lastGuestSent.right;
        if (gSmash || gRotate || changed || netSyncAcc >= 0.032) {
          netSyncAcc = 0;
          lastGuestSent = { up: gUp, down: gDown, left: gLeft, right: gRight };
          onSendGuestInput(gUp, gDown, gSmash, {
            left: gLeft,
            right: gRight,
            rotate: gRotate,
            softDrop: gDown,
            hardDrop: gSmash,
          });
        }

        // Apply incoming authoritative snapshot from Host
        if (pendingSnapshotRef.current) {
          const { snapshot, gameState: hostState } = pendingSnapshotRef.current;
          pendingSnapshotRef.current = null;
          applyWorldSnapshot(world, snapshot);

          if (hostState !== gameStateRef.current) {
            onSetGameState(hostState);
          }
          if (
            hostState === 'GAME_OVER' &&
            snapshot.winner &&
            !reportedEndRef.current
          ) {
            reportedEndRef.current = true;
            setHud(buildSnapshot(world));
            onMatchComplete({ ...world.stats }, snapshot.winner);
          }
        }
      } else if (gameStateRef.current === 'PLAYING') {
        const remoteP2 = remoteGuestInputRef.current;
        const allowArrowsForP1 = cfg.mode !== 'LOCAL_2P';

        const p1Smash =
          keySmashRef.current.p1 ||
          (allowArrowsForP1 && keySmashRef.current.p2) ||
          touchHoldRef.current.smash ||
          gp.p1Smash;
        const p2Smash = isOnline
          ? remoteP2.smash
          : keySmashRef.current.p2 || gp.p2Smash;

        const p1Rotate =
          keyRotateRef.current.p1 ||
          (allowArrowsForP1 && keyRotateRef.current.p2) ||
          touchHoldRef.current.rotate ||
          gp.p1Rotate;
        const p2Rotate = isOnline
          ? remoteP2.rotate
          : keyRotateRef.current.p2 || gp.p2Rotate;

        const input: InputState = {
          p1Up:
            keys.has('KeyW') ||
            (allowArrowsForP1 && keys.has('ArrowUp')) ||
            touchHoldRef.current.up ||
            gp.p1Up,
          p1Down:
            keys.has('KeyS') ||
            (allowArrowsForP1 && keys.has('ArrowDown')) ||
            touchHoldRef.current.down ||
            gp.p1Down,
          p1Smash,
          p2Up: isOnline
            ? remoteP2.up
            : keys.has('ArrowUp') || keys.has('KeyI') || gp.p2Up,
          p2Down: isOnline
            ? remoteP2.down
            : keys.has('ArrowDown') || keys.has('KeyK') || gp.p2Down,
          p2Smash,
          pointerY: pointerYRef.current,
          p1Left:
            keys.has('KeyA') ||
            (allowArrowsForP1 && keys.has('ArrowLeft')) ||
            touchHoldRef.current.left ||
            gp.p1Left,
          p1Right:
            keys.has('KeyD') ||
            (allowArrowsForP1 && keys.has('ArrowRight')) ||
            touchHoldRef.current.right ||
            gp.p1Right,
          p1Rotate,
          p1SoftDrop:
            keys.has('KeyS') ||
            (allowArrowsForP1 && keys.has('ArrowDown')) ||
            touchHoldRef.current.down ||
            gp.p1Down,
          p1HardDrop: p1Smash,
          p2Left: isOnline
            ? remoteP2.left
            : keys.has('ArrowLeft') || keys.has('KeyJ') || gp.p2Left,
          p2Right: isOnline
            ? remoteP2.right
            : keys.has('ArrowRight') || keys.has('KeyL') || gp.p2Right,
          p2Rotate,
          p2SoftDrop: isOnline
            ? remoteP2.softDrop
            : keys.has('ArrowDown') || keys.has('KeyK') || gp.p2Down,
          p2HardDrop: isOnline ? remoteP2.hardDrop : p2Smash,
        };

        keySmashRef.current.p1 = false;
        keySmashRef.current.p2 = false;
        keyRotateRef.current.p1 = false;
        keyRotateRef.current.p2 = false;
        touchHoldRef.current.smash = false;
        touchHoldRef.current.rotate = false;
        if (isOnline) {
          remoteP2.smash = false;
          remoteP2.rotate = false;
          remoteP2.hardDrop = false;
        }

        const { matchEnded } = stepWorld(world, cfg, input, dt, false);

        if (matchEnded && world.winner && !reportedEndRef.current) {
          reportedEndRef.current = true;
          setHud(buildSnapshot(world));
          onMatchComplete({ ...world.stats }, world.winner);
          onSetGameState('GAME_OVER');
          if (isOnline) {
            onSendSnapshot(extractWorldSnapshot(world), 'GAME_OVER');
          }
        } else if (isOnline) {
          netSyncAcc += dt;
          if (netSyncAcc >= 0.022) {
            netSyncAcc = 0;
            onSendSnapshot(extractWorldSnapshot(world), gameStateRef.current);
          }
        }
      }

      renderWorld(ctx, world, cfg, reduceMotion);

      hudSyncAcc += dt;
      if (hudSyncAcc >= 0.08) {
        hudSyncAcc = 0;
        setHud(buildSnapshot(world));
        setPadStatus((prev) =>
          prev.count === gp.status.count && prev.effectiveMode === gp.status.effectiveMode
            ? prev
            : gp.status
        );
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [
    onMatchComplete,
    onSendGuestInput,
    onSendSnapshot,
    onSetGameState,
    pendingSnapshotRef,
    remoteGuestInputRef,
  ]);

  const handlePointerMove = useCallback((clientY: number) => {
    if (!configRef.current.mouseControlP1) return;
    if (configRef.current.mode === 'ONLINE_P2P' && onlineRoleRef.current === 'GUEST') {
      return;
    }
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    if (rect.height <= 0) return;
    const normalized = (clientY - rect.top) / rect.height;
    pointerYRef.current = Math.max(0, Math.min(COURT_HEIGHT, normalized * COURT_HEIGHT));
  }, []);

  const p2Label =
    config.mode === 'LOCAL_2P'
      ? 'Jogador 2'
      : config.mode === 'ONLINE_P2P'
        ? 'Jogador 2 (Online)'
        : config.mode === 'SURVIVAL'
          ? 'Parede CPU'
          : 'CPU';

  const isOnline = config.mode === 'ONLINE_P2P';
  const isOnlineGuest = isOnline && onlineRole === 'GUEST';
  const onlineDisconnected =
    isOnline && (onlineStatus === 'DISCONNECTED' || onlineStatus === 'ERROR');

  const formatDuration = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = Math.floor(secs % 60);
    return `${m}:${s.toString().padStart(2, '0')}`;
  };

  const handlePauseToggle = () => {
    if (isOnlineGuest) return;
    drawerAutoPausedRef.current = false;
    const next = gameState === 'PAUSED' ? 'PLAYING' : 'PAUSED';
    onSetGameState(next);
    if (isOnline) {
      onSendOnlineControl(next === 'PAUSED' ? 'PAUSE' : 'RESUME');
    }
  };

  const handleRestartClick = () => {
    drawerAutoPausedRef.current = false;
    setMobileDrawerOpen(false);
    if (isOnline) {
      onSendOnlineControl('RESTART');
    }
    onRestartMatch();
  };

  const handleExitClick = () => {
    drawerAutoPausedRef.current = false;
    setMobileDrawerOpen(false);
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    }
    if (isOnline) {
      onSendOnlineControl('EXIT');
    }
    onExitToMenu();
  };

  const handleOpenMobileDrawer = () => {
    if (gameState === 'PLAYING' && !isOnlineGuest) {
      drawerAutoPausedRef.current = true;
      onSetGameState('PAUSED');
      if (isOnline) {
        onSendOnlineControl('PAUSE');
      }
    } else {
      drawerAutoPausedRef.current = false;
    }
    setMobileDrawerOpen(true);
  };

  const handleCloseMobileDrawer = () => {
    setMobileDrawerOpen(false);
    if (drawerAutoPausedRef.current && gameState === 'PAUSED' && !isOnlineGuest) {
      drawerAutoPausedRef.current = false;
      onSetGameState('PLAYING');
      if (isOnline) {
        onSendOnlineControl('RESUME');
      }
    }
  };

  const handleToggleFullscreen = async () => {
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else {
        await document.documentElement.requestFullscreen();
      }
    } catch {
      // Ignore fullscreen permission errors inside sandboxed iframes
    }
  };

  const volumePercent = Math.round(config.soundVolume * 100);

  return (
    <section className="fixed inset-0 z-20 flex flex-col overflow-hidden bg-[#070B12] md:static md:z-auto md:mx-auto md:block md:max-w-6xl md:overflow-visible md:bg-transparent md:px-6 md:py-5">
      {/* Desktop Top Match HUD (Hidden on Mobile for Clean Fullscreen) */}
      <div className="mb-3 hidden flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-800 bg-[#111A2E] px-4 py-3 md:flex">
        <div className="flex items-center gap-4">
          <div>
            <div className="text-xs font-semibold text-red-400">
              Jogador 1 {isOnline && onlineRole === 'HOST' ? '(Você)' : ''}
            </div>
            <div className="font-mono-tabular text-xs text-slate-400">
              {hud.p1PetHold > 0
                ? `Pet: ${hud.p1PetHold.toFixed(1)}s`
                : `Smash ${hud.smashCharge1}%`}
            </div>
          </div>
          <div className="font-display text-4xl font-bold tabular-nums text-slate-100">
            {config.mode === 'SURVIVAL' ? hud.survivalPoints : hud.score1}
          </div>
        </div>

        <div className="font-mono-tabular flex flex-wrap items-center gap-3 text-xs text-slate-300">
          <span>Rali: {hud.currentRally}</span>
          <span aria-hidden="true" className="text-slate-600">·</span>
          <span>Máx: {hud.maxSpeedKmh} km/h</span>
          <span aria-hidden="true" className="text-slate-600">·</span>
          {config.mode === 'SURVIVAL' ? (
            <span className="text-emerald-400">Vidas: {hud.lives}/3</span>
          ) : (
            <span>Meta: {config.pointsToWin} pts</span>
          )}
        </div>

        <div className="flex items-center gap-4">
          <div className="font-display text-4xl font-bold tabular-nums text-slate-100">
            {hud.score2}
          </div>
          <div className="text-right">
            <div className="text-xs font-semibold text-blue-400">
              {p2Label} {isOnline && onlineRole === 'GUEST' ? '(Você)' : ''}
            </div>
            <div className="font-mono-tabular text-xs text-slate-400">
              {hud.p2PetHold > 0
                ? `Pet: ${hud.p2PetHold.toFixed(1)}s`
                : `Smash ${hud.smashCharge2}%`}
            </div>
          </div>
        </div>
      </div>

      {/* Desktop Arena Controls Strip (Hidden on Mobile) */}
      <div className="mb-3 hidden flex-wrap items-center justify-between gap-3 text-xs md:flex">
        <div className="flex flex-wrap items-center gap-3 text-slate-400">
          {isOnline ? (
            <span className="font-mono-tabular flex items-center gap-1.5 text-cyan-300">
              <Globe className="h-3.5 w-3.5" />
              <span>
                Sala {onlineRoomCode}
                {onlineLatencyMs !== null ? ` · ${onlineLatencyMs} ms` : ''}
              </span>
            </span>
          ) : hud.pacmanActive ? (
            <span className="text-yellow-300 font-medium">
              Pac-Man: W·A·S·D {config.mode !== 'LOCAL_2P' ? 'ou Setas ' : ''}(Coma as bolinhas)
              {config.mode === 'LOCAL_2P' ? ' | Fantasma J2: ←/↑/↓/→ (Pegue o ⚡)' : ''}
            </span>
          ) : hud.pinballActive ? (
            <span className="text-slate-100 font-medium">
              Pinball: W (Pá Sup.) · S (Pá Inf.) · Espaço (Ambas) — derrube no buraco rival!
              {config.mode === 'LOCAL_2P' ? ' | J2: ↑ / ↓ / Enter' : ''}
            </span>
          ) : hud.tetrisActive ? (
            <span className="text-purple-300 font-medium">
              Tetris: A/D Mover · W Girar · S Descer · Espaço Cair
              {config.mode === 'LOCAL_2P' ? ' | J2: ←/→ · ↑ Girar · ↓ · Enter' : ''}
            </span>
          ) : (
            <span>
              J1:{' '}
              {config.mouseControlP1
                ? 'Mouse / W·S / ↑·↓'
                : config.mode === 'LOCAL_2P'
                  ? 'W / S'
                  : 'W·S ou ↑·↓'}{' '}
              · Espaço (Smash)
            </span>
          )}

          {padStatus.count > 0 && (
            <>
              <span aria-hidden="true">·</span>
              <span className="flex items-center gap-1 text-emerald-300">
                <Gamepad2 className="h-3.5 w-3.5" />
                <span>
                  {padStatus.effectiveMode === 'SPLIT_1P_2P'
                    ? '1 Controle Dividido'
                    : padStatus.effectiveMode === 'DUAL_CONTROLLERS'
                      ? '2 Controles Ativos'
                      : 'Controle Ativo'}
                </span>
              </span>
            </>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() =>
              onChangeConfig({
                theme: config.theme === 'ARCADE' ? 'TUI_CLASSIC' : 'ARCADE',
              })
            }
            className="flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 font-medium text-slate-200 transition-colors hover:border-slate-500 whitespace-nowrap"
          >
            {config.theme === 'ARCADE' ? (
              <>
                <Terminal className="h-3.5 w-3.5 text-cyan-400" />
                <span>Modo TUI 80×24</span>
              </>
            ) : (
              <>
                <Monitor className="h-3.5 w-3.5 text-cyan-400" />
                <span>Modo Arcade HD</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => onChangeConfig({ soundEnabled: !config.soundEnabled })}
            aria-label={config.soundEnabled ? 'Silenciar áudio' : 'Ativar áudio'}
            className="flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 font-medium text-slate-200 transition-colors hover:border-slate-500 whitespace-nowrap"
          >
            {config.soundEnabled ? (
              <>
                <Volume2 className="h-3.5 w-3.5 text-emerald-400" />
                <span>Som</span>
              </>
            ) : (
              <>
                <VolumeX className="h-3.5 w-3.5 text-slate-400" />
                <span>Mudo</span>
              </>
            )}
          </button>

          {gameState !== 'GAME_OVER' && !isOnlineGuest && (
            <button
              type="button"
              onClick={handlePauseToggle}
              className="flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 font-medium text-slate-200 transition-colors hover:border-slate-500 whitespace-nowrap"
            >
              {gameState === 'PAUSED' ? (
                <>
                  <Play className="h-3.5 w-3.5 text-cyan-400" />
                  <span>Continuar</span>
                </>
              ) : (
                <>
                  <Pause className="h-3.5 w-3.5 text-amber-400" />
                  <span>Pausar</span>
                </>
              )}
            </button>
          )}

          <button
            type="button"
            onClick={handleExitClick}
            className="flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 font-medium text-slate-300 transition-colors hover:border-slate-500 hover:text-slate-100 whitespace-nowrap"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Menu</span>
          </button>
        </div>
      </div>

      {/* Main Canvas Stage (Fullscreen on Mobile, Framed 16:9 on Desktop) */}
      <div className="relative flex min-h-0 w-full flex-1 items-center justify-center overflow-hidden bg-[#070B12] md:block md:flex-none md:rounded-xl md:border md:border-slate-800">
        {/* Minimal Floating Mobile Header: Sidebar Trigger + Quiet Score */}
        <button
          type="button"
          onClick={handleOpenMobileDrawer}
          aria-label="Abrir opções e configurações"
          className="absolute left-2.5 top-2.5 z-30 flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-slate-700/70 bg-slate-900/75 text-slate-100 backdrop-blur-md transition-transform active:scale-95 md:hidden"
        >
          <Menu className="h-5 w-5" />
        </button>

        <div className="pointer-events-none absolute left-1/2 top-3 z-20 -translate-x-1/2 md:hidden">
          <div className="font-mono-tabular flex items-center gap-2 rounded-lg bg-slate-950/55 px-3 py-1 text-xs font-bold text-slate-100 backdrop-blur-xs">
            <span className="text-red-400">
              {config.mode === 'SURVIVAL' ? `${hud.survivalPoints} pts` : hud.score1}
            </span>
            <span aria-hidden="true" className="text-slate-500">
              ·
            </span>
            <span className="text-blue-400">
              {config.mode === 'SURVIVAL' ? `${hud.lives}V` : hud.score2}
            </span>
          </div>
        </div>

        <canvas
          ref={canvasRef}
          width={COURT_WIDTH}
          height={COURT_HEIGHT}
          onMouseMove={(e) => handlePointerMove(e.clientY)}
          onMouseLeave={() => {
            pointerYRef.current = null;
          }}
          onTouchStart={(e) => {
            if (e.touches[0]) {
              handlePointerMove(e.touches[0].clientY);
            }
          }}
          onTouchMove={(e) => {
            if (e.touches[0]) {
              handlePointerMove(e.touches[0].clientY);
            }
          }}
          onTouchEnd={() => {
            pointerYRef.current = null;
          }}
          onClick={() => {
            if (gameState === 'PLAYING' && config.mouseControlP1) {
              touchHoldRef.current.smash = true;
            }
          }}
          className="block aspect-video max-h-full max-w-full cursor-crosshair touch-none select-none md:h-auto md:w-full"
        />

        {/* Online Disconnected Overlay */}
        {onlineDisconnected && (
          <div className="absolute inset-0 flex items-center justify-center bg-slate-950/85 backdrop-blur-xs p-4">
            <div className="w-full max-w-sm rounded-xl border border-slate-700 bg-[#111A2E] p-6 text-center">
              <h2 className="font-display text-3xl font-bold text-red-400">
                Conexão Encerrada
              </h2>
              <p className="mt-2 text-sm text-slate-300">
                O outro jogador saiu da sala ou a conexão P2P foi interrompida.
              </p>
              <button
                type="button"
                onClick={onExitToMenu}
                className="mt-5 w-full rounded-lg bg-cyan-500 px-4 py-2.5 text-sm font-bold text-slate-950 hover:bg-cyan-400"
              >
                Voltar ao Menu
              </button>
            </div>
          </div>
        )}

        {/* Pause Overlay (hidden while mobile sidebar drawer is open) */}
        {!mobileDrawerOpen && !onlineDisconnected && gameState === 'PAUSED' && (
          <div className="absolute inset-0 flex items-center justify-center bg-slate-950/80 backdrop-blur-xs p-4">
            <div className="w-full max-w-sm rounded-xl border border-slate-700 bg-[#111A2E] p-6 text-center">
              <h2 className="font-display text-3xl font-bold text-slate-100">
                Partida Pausada
              </h2>
              <p className="mt-1 text-sm text-slate-400">
                {isOnlineGuest
                  ? 'Aguardando o anfitrião retomar a partida'
                  : 'Pressione Esc ou P para retornar à quadra'}
              </p>

              <div className="mt-6 flex flex-col gap-2.5">
                {!isOnlineGuest && (
                  <>
                    <button
                      type="button"
                      onClick={handlePauseToggle}
                      className="w-full rounded-lg bg-cyan-500 px-4 py-2.5 text-sm font-bold text-slate-950 transition-colors hover:bg-cyan-400 whitespace-nowrap"
                    >
                      Continuar
                    </button>
                    <button
                      type="button"
                      onClick={handleRestartClick}
                      className="w-full rounded-lg border border-slate-700 bg-slate-900 px-4 py-2.5 text-sm font-medium text-slate-200 transition-colors hover:border-slate-500 whitespace-nowrap"
                    >
                      Reiniciar Partida
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={handleExitClick}
                  className="w-full rounded-lg px-4 py-2 text-sm font-medium text-slate-400 transition-colors hover:text-slate-200 whitespace-nowrap"
                >
                  Voltar ao Menu
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Game Over / Victory Overlay */}
        {!onlineDisconnected && gameState === 'GAME_OVER' && (
          <div className="absolute inset-0 flex items-center justify-center bg-slate-950/85 backdrop-blur-xs p-4">
            <div className="w-full max-w-md rounded-xl border border-slate-700 bg-[#111A2E] p-6">
              <div className="text-center">
                <p className="text-xs font-semibold text-emerald-400">
                  Fim de Partida
                </p>
                <h2 className="font-display mt-1 text-4xl font-bold text-slate-100">
                  {config.mode === 'SURVIVAL'
                    ? `Pontuação: ${hud.survivalPoints}`
                    : hud.winner === 1
                      ? 'Jogador 1 Venceu'
                      : `${p2Label} Venceu`}
                </h2>
                <p className="font-mono-tabular mt-1 text-sm text-slate-400">
                  Placar final: {hud.score1} × {hud.score2} · Duração {formatDuration(hud.elapsedSeconds)}
                </p>
              </div>

              <div className="mt-5 grid grid-cols-3 gap-3 border-y border-slate-800 py-4 text-center">
                <div>
                  <div className="text-xs text-slate-400">Melhor Rali</div>
                  <div className="font-mono-tabular mt-1 text-lg font-bold text-slate-100">
                    {hud.bestRally}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-slate-400">Velocidade Máx.</div>
                  <div className="font-mono-tabular mt-1 text-lg font-bold text-amber-400">
                    {hud.maxSpeedKmh} km/h
                  </div>
                </div>
                <div>
                  <div className="text-xs text-slate-400">Smashes</div>
                  <div className="font-mono-tabular mt-1 text-lg font-bold text-cyan-400">
                    {hud.smashes1 + hud.smashes2}
                  </div>
                </div>
              </div>

              <div className="mt-5 flex flex-col gap-2.5 sm:flex-row">
                {!isOnlineGuest && (
                  <button
                    type="button"
                    onClick={handleRestartClick}
                    className="flex flex-1 items-center justify-center gap-2 rounded-lg bg-cyan-500 px-4 py-2.5 text-sm font-bold text-slate-950 transition-colors hover:bg-cyan-400 whitespace-nowrap"
                  >
                    <RotateCcw className="h-4 w-4" />
                    <span>Jogar Novamente</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleExitClick}
                  className="flex-1 rounded-lg border border-slate-700 bg-slate-900 px-4 py-2.5 text-sm font-medium text-slate-200 transition-colors hover:border-slate-500 whitespace-nowrap"
                >
                  {isOnlineGuest ? 'Sair da Sala' : 'Configurar Modo'}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Mobile / Touch Action Pad */}
      {hud.pacmanActive ? (
        <div className="grid shrink-0 grid-cols-4 gap-2 bg-[#070B12]/95 px-3 pt-1.5 pb-[max(0.6rem,env(safe-area-inset-bottom))] md:hidden">
          <button
            type="button"
            onTouchStart={() => {
              touchHoldRef.current.left = true;
            }}
            onTouchEnd={() => {
              touchHoldRef.current.left = false;
            }}
            onTouchCancel={() => {
              touchHoldRef.current.left = false;
            }}
            onMouseDown={() => {
              touchHoldRef.current.left = true;
            }}
            onMouseUp={() => {
              touchHoldRef.current.left = false;
            }}
            aria-label="Mover esquerda"
            className="flex min-h-[44px] items-center justify-center rounded-lg border border-yellow-500/50 bg-slate-900 text-yellow-300 active:bg-slate-800"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>

          <button
            type="button"
            onTouchStart={() => {
              touchHoldRef.current.up = true;
            }}
            onTouchEnd={() => {
              touchHoldRef.current.up = false;
            }}
            onTouchCancel={() => {
              touchHoldRef.current.up = false;
            }}
            onMouseDown={() => {
              touchHoldRef.current.up = true;
            }}
            onMouseUp={() => {
              touchHoldRef.current.up = false;
            }}
            aria-label="Mover cima"
            className="flex min-h-[44px] items-center justify-center rounded-lg border border-yellow-500/50 bg-slate-900 text-yellow-300 active:bg-slate-800"
          >
            <ChevronUp className="h-5 w-5" />
          </button>

          <button
            type="button"
            onTouchStart={() => {
              touchHoldRef.current.down = true;
            }}
            onTouchEnd={() => {
              touchHoldRef.current.down = false;
            }}
            onTouchCancel={() => {
              touchHoldRef.current.down = false;
            }}
            onMouseDown={() => {
              touchHoldRef.current.down = true;
            }}
            onMouseUp={() => {
              touchHoldRef.current.down = false;
            }}
            aria-label="Mover baixo"
            className="flex min-h-[44px] items-center justify-center rounded-lg border border-yellow-500/50 bg-slate-900 text-yellow-300 active:bg-slate-800"
          >
            <ChevronDown className="h-5 w-5" />
          </button>

          <button
            type="button"
            onTouchStart={() => {
              touchHoldRef.current.right = true;
            }}
            onTouchEnd={() => {
              touchHoldRef.current.right = false;
            }}
            onTouchCancel={() => {
              touchHoldRef.current.right = false;
            }}
            onMouseDown={() => {
              touchHoldRef.current.right = true;
            }}
            onMouseUp={() => {
              touchHoldRef.current.right = false;
            }}
            aria-label="Mover direita"
            className="flex min-h-[44px] items-center justify-center rounded-lg border border-yellow-500/50 bg-slate-900 text-yellow-300 active:bg-slate-800"
          >
            <ChevronRight className="h-5 w-5" />
          </button>
        </div>
      ) : hud.tetrisActive ? (
        <div className="grid shrink-0 grid-cols-5 gap-2 bg-[#070B12]/95 px-3 pt-1.5 pb-[max(0.6rem,env(safe-area-inset-bottom))] md:hidden">
          <button
            type="button"
            onTouchStart={() => {
              touchHoldRef.current.left = true;
            }}
            onTouchEnd={() => {
              touchHoldRef.current.left = false;
            }}
            onMouseDown={() => {
              touchHoldRef.current.left = true;
            }}
            onMouseUp={() => {
              touchHoldRef.current.left = false;
            }}
            aria-label="Mover esquerda"
            className="flex min-h-[44px] items-center justify-center rounded-lg border border-slate-700 bg-slate-900 text-slate-200 active:bg-slate-800"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>

          <button
            type="button"
            onClick={() => {
              touchHoldRef.current.rotate = true;
            }}
            aria-label="Girar peça"
            className="flex min-h-[44px] items-center justify-center rounded-lg border border-cyan-500/60 bg-cyan-500/15 text-cyan-300 active:bg-cyan-500/25"
          >
            <RotateCw className="h-5 w-5" />
          </button>

          <button
            type="button"
            onTouchStart={() => {
              touchHoldRef.current.down = true;
            }}
            onTouchEnd={() => {
              touchHoldRef.current.down = false;
            }}
            onMouseDown={() => {
              touchHoldRef.current.down = true;
            }}
            onMouseUp={() => {
              touchHoldRef.current.down = false;
            }}
            aria-label="Descer rápido"
            className="flex min-h-[44px] items-center justify-center rounded-lg border border-slate-700 bg-slate-900 text-slate-200 active:bg-slate-800"
          >
            <ChevronDown className="h-5 w-5" />
          </button>

          <button
            type="button"
            onClick={() => {
              touchHoldRef.current.smash = true;
            }}
            aria-label="Queda instantânea"
            className="flex min-h-[44px] items-center justify-center rounded-lg border border-amber-500/60 bg-amber-500/15 text-amber-300 active:bg-amber-500/25"
          >
            <Zap className="h-5 w-5" />
          </button>

          <button
            type="button"
            onTouchStart={() => {
              touchHoldRef.current.right = true;
            }}
            onTouchEnd={() => {
              touchHoldRef.current.right = false;
            }}
            onMouseDown={() => {
              touchHoldRef.current.right = true;
            }}
            onMouseUp={() => {
              touchHoldRef.current.right = false;
            }}
            aria-label="Mover direita"
            className="flex min-h-[44px] items-center justify-center rounded-lg border border-slate-700 bg-slate-900 text-slate-200 active:bg-slate-800"
          >
            <ChevronRight className="h-5 w-5" />
          </button>
        </div>
      ) : (
        <div className="grid shrink-0 grid-cols-3 gap-2.5 bg-[#070B12]/95 px-3 pt-1.5 pb-[max(0.6rem,env(safe-area-inset-bottom))] md:hidden">
          <button
            type="button"
            onTouchStart={() => {
              pointerYRef.current = null;
              touchHoldRef.current.up = true;
            }}
            onTouchEnd={() => {
              touchHoldRef.current.up = false;
            }}
            onTouchCancel={() => {
              touchHoldRef.current.up = false;
            }}
            onMouseDown={() => {
              pointerYRef.current = null;
              touchHoldRef.current.up = true;
            }}
            onMouseUp={() => {
              touchHoldRef.current.up = false;
            }}
            className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 text-sm font-semibold text-slate-200 active:bg-slate-800 whitespace-nowrap"
          >
            <ChevronUp className="h-4 w-4" />
            <span>{hud.pinballActive ? 'Pá Sup.' : 'Subir'}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              touchHoldRef.current.smash = true;
            }}
            className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg border border-amber-500/60 bg-amber-500/15 text-sm font-bold text-amber-300 active:bg-amber-500/25 whitespace-nowrap"
          >
            <Zap className="h-4 w-4" />
            <span>{hud.pinballActive ? 'Ambas' : 'Smash'}</span>
          </button>

          <button
            type="button"
            onTouchStart={() => {
              pointerYRef.current = null;
              touchHoldRef.current.down = true;
            }}
            onTouchEnd={() => {
              touchHoldRef.current.down = false;
            }}
            onTouchCancel={() => {
              touchHoldRef.current.down = false;
            }}
            onMouseDown={() => {
              pointerYRef.current = null;
              touchHoldRef.current.down = true;
            }}
            onMouseUp={() => {
              touchHoldRef.current.down = false;
            }}
            className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 text-sm font-semibold text-slate-200 active:bg-slate-800 whitespace-nowrap"
          >
            <ChevronDown className="h-4 w-4" />
            <span>{hud.pinballActive ? 'Pá Inf.' : 'Descer'}</span>
          </button>
        </div>
      )}

      {/* Mobile Slide-Out Options & Settings Sidebar Drawer */}
      <div
        aria-hidden={!mobileDrawerOpen}
        className={`fixed inset-0 z-50 md:hidden ${
          mobileDrawerOpen ? 'pointer-events-auto' : 'pointer-events-none'
        }`}
      >
        {/* Backdrop */}
        <div
          onClick={handleCloseMobileDrawer}
          className={`absolute inset-0 bg-black/65 backdrop-blur-xs transition-opacity duration-200 ${
            mobileDrawerOpen ? 'opacity-100' : 'opacity-0'
          }`}
        />

        {/* Sidebar Panel */}
        <aside
          className={`relative flex h-full w-[300px] max-w-[86vw] flex-col border-r border-slate-800 bg-[#0B1120]/95 shadow-2xl backdrop-blur-md transition-transform duration-200 ${
            mobileDrawerOpen ? 'translate-x-0' : '-translate-x-full'
          }`}
        >
          <div className="flex items-center justify-between border-b border-slate-800 px-4 py-3">
            <h2 className="font-display text-xl font-bold tracking-tight text-slate-100">
              Opções da Partida
            </h2>
            <button
              type="button"
              onClick={handleCloseMobileDrawer}
              aria-label="Fechar barra lateral"
              className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-slate-400 hover:bg-slate-800/70 hover:text-slate-100"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <div className="flex-1 space-y-5 overflow-y-auto px-4 py-4">
            {/* Match Score & Stats */}
            <div className="space-y-2 border-b border-slate-800/80 pb-4">
              <div className="flex items-baseline justify-between">
                <span className="text-xs font-semibold text-red-400">Jogador 1</span>
                <span className="font-display text-3xl font-bold tabular-nums text-slate-100">
                  {config.mode === 'SURVIVAL' ? hud.survivalPoints : hud.score1}
                  <span className="mx-2 text-lg text-slate-600">×</span>
                  {hud.score2}
                </span>
                <span className="text-xs font-semibold text-blue-400">{p2Label}</span>
              </div>

              <div className="font-mono-tabular flex flex-wrap items-center justify-center gap-2 text-xs text-slate-400">
                <span>Rali: {hud.currentRally}</span>
                <span aria-hidden="true">·</span>
                <span>Máx: {hud.maxSpeedKmh} km/h</span>
                <span aria-hidden="true">·</span>
                {config.mode === 'SURVIVAL' ? (
                  <span className="text-emerald-400">Vidas: {hud.lives}/3</span>
                ) : (
                  <span>Meta: {config.pointsToWin} pts</span>
                )}
              </div>

              {isOnline && (
                <div className="font-mono-tabular flex items-center justify-center gap-1.5 pt-1 text-xs text-cyan-300">
                  <Globe className="h-3.5 w-3.5" />
                  <span>
                    Sala {onlineRoomCode}
                    {onlineLatencyMs !== null ? ` · ${onlineLatencyMs} ms` : ''}
                  </span>
                </div>
              )}
            </div>

            {/* Match Actions */}
            <div className="space-y-2">
              <span className="block text-xs font-semibold text-slate-400">Partida</span>

              {gameState !== 'GAME_OVER' && !isOnlineGuest && (
                <button
                  type="button"
                  onClick={() => {
                    if (gameState === 'PAUSED') {
                      drawerAutoPausedRef.current = false;
                      setMobileDrawerOpen(false);
                      onSetGameState('PLAYING');
                      if (isOnline) onSendOnlineControl('RESUME');
                    } else {
                      handlePauseToggle();
                    }
                  }}
                  className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-cyan-500 px-4 py-2.5 text-sm font-bold text-slate-950 transition-colors hover:bg-cyan-400 whitespace-nowrap"
                >
                  {gameState === 'PAUSED' ? (
                    <>
                      <Play className="h-4 w-4 fill-current" />
                      <span>Continuar Jogo</span>
                    </>
                  ) : (
                    <>
                      <Pause className="h-4 w-4" />
                      <span>Pausar Partida</span>
                    </>
                  )}
                </button>
              )}

              {!isOnlineGuest && (
                <button
                  type="button"
                  onClick={handleRestartClick}
                  className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-900 px-4 py-2.5 text-sm font-medium text-slate-200 transition-colors hover:border-slate-500 whitespace-nowrap"
                >
                  <RotateCcw className="h-4 w-4 text-slate-400" />
                  <span>Reiniciar Partida</span>
                </button>
              )}

              <button
                type="button"
                onClick={handleToggleFullscreen}
                className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-900 px-4 py-2.5 text-sm font-medium text-slate-200 transition-colors hover:border-slate-500 whitespace-nowrap"
              >
                {isFullscreen ? (
                  <>
                    <Minimize2 className="h-4 w-4 text-cyan-400" />
                    <span>Sair da Tela Cheia</span>
                  </>
                ) : (
                  <>
                    <Maximize2 className="h-4 w-4 text-cyan-400" />
                    <span>Expandir Tela Cheia</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={handleExitClick}
                className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-slate-800 bg-slate-900/50 px-4 py-2.5 text-sm font-medium text-slate-300 transition-colors hover:border-slate-600 whitespace-nowrap"
              >
                <ArrowLeft className="h-4 w-4 text-slate-400" />
                <span>Voltar ao Menu Inicial</span>
              </button>
            </div>

            {/* Settings */}
            <div className="space-y-3 border-t border-slate-800/80 pt-4">
              <span className="block text-xs font-semibold text-slate-400">Configurações</span>

              <div>
                <span className="mb-1.5 block text-xs text-slate-300">Visual da Quadra</span>
                <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-slate-800 bg-slate-900 p-1">
                  <button
                    type="button"
                    onClick={() => onChangeConfig({ theme: 'ARCADE' })}
                    className={`flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                      config.theme === 'ARCADE'
                        ? 'bg-slate-700 text-slate-100'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    <Monitor className="h-3.5 w-3.5" />
                    <span>Arcade HD</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onChangeConfig({ theme: 'TUI_CLASSIC' })}
                    className={`flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                      config.theme === 'TUI_CLASSIC'
                        ? 'bg-slate-700 text-slate-100'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    <Terminal className="h-3.5 w-3.5" />
                    <span>TUI 80×24</span>
                  </button>
                </div>
              </div>

              <div className="space-y-2 rounded-xl border border-slate-800 bg-slate-900/60 p-3">
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-2 text-xs font-semibold text-slate-200">
                    {config.soundEnabled && volumePercent > 0 ? (
                      <Volume2 className="h-4 w-4 text-emerald-400" />
                    ) : (
                      <VolumeX className="h-4 w-4 text-slate-500" />
                    )}
                    <span>Áudio ({config.soundEnabled ? `${volumePercent}%` : 'Mudo'})</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => onChangeConfig({ soundEnabled: !config.soundEnabled })}
                    className="min-h-[36px] rounded-lg border border-slate-700 px-2.5 text-xs font-medium text-slate-200 hover:border-slate-500 whitespace-nowrap"
                  >
                    {config.soundEnabled ? 'Silenciar' : 'Ativar'}
                  </button>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={config.soundEnabled ? volumePercent : 0}
                  aria-label="Volume do áudio"
                  onChange={(e) => {
                    const val = Number(e.target.value) / 100;
                    onChangeConfig({
                      soundVolume: val,
                      soundEnabled: val > 0,
                    });
                    soundFX.setEnabled(val > 0);
                    soundFX.setVolume(val);
                  }}
                  className="h-2 w-full cursor-pointer accent-cyan-400"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => onChangeConfig({ mouseControlP1: !config.mouseControlP1 })}
                  className={`min-h-[48px] rounded-xl border px-3 py-2 text-left text-xs transition-colors ${
                    config.mouseControlP1
                      ? 'border-cyan-500/60 bg-cyan-500/10 text-cyan-200'
                      : 'border-slate-700 bg-slate-900/60 text-slate-400'
                  }`}
                >
                  <div className="font-semibold">Arrastar Tela</div>
                  <div className="mt-0.5 text-[11px] opacity-80">
                    {config.mouseControlP1 ? 'Ativado' : 'Desativado'}
                  </div>
                </button>

                {!isOnlineGuest && (
                  <button
                    type="button"
                    onClick={() => onChangeConfig({ powerUpsEnabled: !config.powerUpsEnabled })}
                    className={`min-h-[48px] rounded-xl border px-3 py-2 text-left text-xs transition-colors ${
                      config.powerUpsEnabled
                        ? 'border-emerald-500/60 bg-emerald-500/10 text-emerald-200'
                        : 'border-slate-700 bg-slate-900/60 text-slate-400'
                    }`}
                  >
                    <div className="font-semibold">Poderes</div>
                    <div className="mt-0.5 text-[11px] opacity-80">
                      {config.powerUpsEnabled ? 'Ativados' : 'Desativados'}
                    </div>
                  </button>
                )}
              </div>
            </div>

            {/* Active Mode Tip */}
            <div className="border-t border-slate-800/80 pt-3 text-xs text-slate-400">
              {hud.pacmanActive
                ? 'Pac-Man: use as setas inferiores para comer todas as bolinhas.'
                : hud.pinballActive
                  ? 'Pinball: acione Pá Sup./Inf. ou Ambas para catapultar a bola.'
                  : hud.tetrisActive
                    ? 'Tetris: mova, gire e encaixe os blocos antes do oponente.'
                    : 'Dica: arraste o dedo na quadra ou use os botões inferiores e Smash.'}
            </div>
          </div>
        </aside>
      </div>
    </section>
  );
}
