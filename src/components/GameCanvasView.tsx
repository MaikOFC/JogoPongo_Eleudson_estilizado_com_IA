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
import { useMobileViewport } from '../utils/useMobileViewport';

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

interface TouchHoldState {
  up: boolean;
  down: boolean;
  left: boolean;
  right: boolean;
  smash: boolean;
  rotate: boolean;
  p2Up: boolean;
  p2Down: boolean;
  p2Left: boolean;
  p2Right: boolean;
  p2Smash: boolean;
  p2Rotate: boolean;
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
  const { isMobileLayout, isPortrait, viewportWidth, viewportHeight } = useMobileViewport();
  const isRotatedLandscape = isMobileLayout && isPortrait;
  const isMobileRef = useRef(isMobileLayout);
  isMobileRef.current = isMobileLayout;
  const isRotatedLandscapeRef = useRef(isRotatedLandscape);
  isRotatedLandscapeRef.current = isRotatedLandscape;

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
  const touchHoldRef = useRef<TouchHoldState>({
    up: false,
    down: false,
    left: false,
    right: false,
    smash: false,
    rotate: false,
    p2Up: false,
    p2Down: false,
    p2Left: false,
    p2Right: false,
    p2Smash: false,
    p2Rotate: false,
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

  // Attempt native landscape lock on mobile browsers that support it
  useEffect(() => {
    if (!isMobileLayout) return;
    const orientationApi = screen.orientation as ScreenOrientation & {
      lock?: (orientation: string) => Promise<void>;
    };
    orientationApi?.lock?.('landscape').catch(() => {});
  }, [isMobileLayout]);

  useEffect(() => {
    worldRef.current = createInitialWorld(configRef.current, testModeRef.current);
    reportedEndRef.current = false;
    pointerYRef.current = null;
    pendingSnapshotRef.current = null;
    touchHoldRef.current = {
      up: false,
      down: false,
      left: false,
      right: false,
      smash: false,
      rotate: false,
      p2Up: false,
      p2Down: false,
      p2Left: false,
      p2Right: false,
      p2Smash: false,
      p2Rotate: false,
    };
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
        touchHoldRef.current.p2Smash = false;
        touchHoldRef.current.p2Rotate = false;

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
          : keySmashRef.current.p2 || touchHoldRef.current.p2Smash || gp.p2Smash;

        const p1Rotate =
          keyRotateRef.current.p1 ||
          (allowArrowsForP1 && keyRotateRef.current.p2) ||
          touchHoldRef.current.rotate ||
          gp.p1Rotate;
        const p2Rotate = isOnline
          ? remoteP2.rotate
          : keyRotateRef.current.p2 || touchHoldRef.current.p2Rotate || gp.p2Rotate;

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
            : keys.has('ArrowUp') ||
              keys.has('KeyI') ||
              touchHoldRef.current.p2Up ||
              gp.p2Up,
          p2Down: isOnline
            ? remoteP2.down
            : keys.has('ArrowDown') ||
              keys.has('KeyK') ||
              touchHoldRef.current.p2Down ||
              gp.p2Down,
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
            : keys.has('ArrowLeft') ||
              keys.has('KeyJ') ||
              touchHoldRef.current.p2Left ||
              gp.p2Left,
          p2Right: isOnline
            ? remoteP2.right
            : keys.has('ArrowRight') ||
              keys.has('KeyL') ||
              touchHoldRef.current.p2Right ||
              gp.p2Right,
          p2Rotate,
          p2SoftDrop: isOnline
            ? remoteP2.softDrop
            : keys.has('ArrowDown') ||
              keys.has('KeyK') ||
              touchHoldRef.current.p2Down ||
              gp.p2Down,
          p2HardDrop: isOnline ? remoteP2.hardDrop : p2Smash,
        };

        keySmashRef.current.p1 = false;
        keySmashRef.current.p2 = false;
        keyRotateRef.current.p1 = false;
        keyRotateRef.current.p2 = false;
        touchHoldRef.current.smash = false;
        touchHoldRef.current.rotate = false;
        touchHoldRef.current.p2Smash = false;
        touchHoldRef.current.p2Rotate = false;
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

  const handlePointerMove = useCallback((clientX: number, clientY: number) => {
    if (!configRef.current.mouseControlP1) return;
    if (configRef.current.mode === 'ONLINE_P2P' && onlineRoleRef.current === 'GUEST') {
      return;
    }
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    let normalized: number;
    if (isRotatedLandscapeRef.current) {
      if (rect.width <= 0) return;
      // Container is rotated +90deg clockwise: visual top edge (y=0) maps to physical rect.right
      normalized = (rect.right - clientX) / rect.width;
    } else {
      if (rect.height <= 0) return;
      normalized = (clientY - rect.top) / rect.height;
    }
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
  const isLocal2P = config.mode === 'LOCAL_2P';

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
        const orientationApi = screen.orientation as ScreenOrientation & {
          lock?: (orientation: string) => Promise<void>;
        };
        orientationApi?.lock?.('landscape').catch(() => {});
      }
    } catch {
      // Ignore fullscreen permission errors inside sandboxed iframes
    }
  };

  const holdProps = (
    field: keyof TouchHoldState,
    clearPointer = false
  ) => ({
    onPointerDown: (e: React.PointerEvent<HTMLButtonElement>) => {
      e.preventDefault();
      if (clearPointer) pointerYRef.current = null;
      touchHoldRef.current[field] = true;
    },
    onPointerUp: () => {
      touchHoldRef.current[field] = false;
    },
    onPointerCancel: () => {
      touchHoldRef.current[field] = false;
    },
    onPointerLeave: () => {
      touchHoldRef.current[field] = false;
    },
  });

  const pulseProps = (field: 'smash' | 'rotate' | 'p2Smash' | 'p2Rotate') => ({
    onPointerDown: (e: React.PointerEvent<HTMLButtonElement>) => {
      e.preventDefault();
      touchHoldRef.current[field] = true;
    },
  });

  const volumePercent = Math.round(config.soundVolume * 100);

  // Adaptive horizontal dimensions for mobile
  const stageW = isRotatedLandscape ? viewportHeight : viewportWidth;
  const stageH = isRotatedLandscape ? viewportWidth : viewportHeight;
  const railWidth = Math.max(72, Math.min(112, Math.round(stageW * 0.128)));
  const compactRail = stageH < 380;

  const mobileStageStyle: React.CSSProperties | undefined = isMobileLayout
    ? isRotatedLandscape
      ? {
          width: `${viewportHeight}px`,
          height: `${viewportWidth}px`,
          top: '50%',
          left: '50%',
          transform: 'translate(-50%, -50%) rotate(90deg)',
          paddingLeft: 'max(4px, env(safe-area-inset-bottom))',
          paddingRight: 'max(4px, env(safe-area-inset-top))',
        }
      : {
          width: `${viewportWidth}px`,
          height: `${viewportHeight}px`,
          top: 0,
          left: 0,
          paddingLeft: 'max(4px, env(safe-area-inset-left))',
          paddingRight: 'max(4px, env(safe-area-inset-right))',
        }
    : undefined;

  return (
    <section
      style={mobileStageStyle}
      className={
        isMobileLayout
          ? 'fixed z-20 flex flex-row overflow-hidden bg-[#070B12] touch-none select-none'
          : 'mx-auto block max-w-6xl px-6 py-5'
      }
    >
      {/* Desktop Top Match HUD */}
      {!isMobileLayout && (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-800 bg-[#111A2E] px-4 py-3">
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
      )}

      {/* Desktop Arena Controls Strip */}
      {!isMobileLayout && (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3 text-xs">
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
              <span className="font-medium text-yellow-300">
                Pac-Man: W·A·S·D {config.mode !== 'LOCAL_2P' ? 'ou Setas ' : ''}(Coma as bolinhas)
                {config.mode === 'LOCAL_2P' ? ' | Fantasma J2: ←/↑/↓/→ (Pegue o ⚡)' : ''}
              </span>
            ) : hud.pinballActive ? (
              <span className="font-medium text-slate-100">
                Pinball: W (Pá Sup.) · S (Pá Inf.) · Espaço (Ambas) — derrube no buraco rival!
                {config.mode === 'LOCAL_2P' ? ' | J2: ↑ / ↓ / Enter' : ''}
              </span>
            ) : hud.tetrisActive ? (
              <span className="font-medium text-purple-300">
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
      )}

      {/* MOBILE LEFT CONTROL RAIL */}
      {isMobileLayout && (
        <div
          style={{ width: `${railWidth}px` }}
          className="flex h-full shrink-0 flex-col justify-between gap-2 border-r border-slate-800/80 bg-[#0B1120]/95 p-1.5"
        >
          {/* Top Bar: Menu Trigger + J1 Score */}
          <div className="flex items-center justify-between gap-1">
            <button
              type="button"
              onClick={handleOpenMobileDrawer}
              aria-label="Abrir opções e configurações"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-700/80 bg-slate-900 text-slate-100 active:scale-95"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="font-mono-tabular flex flex-col items-end pr-0.5 leading-none">
              <span className="text-[10px] font-bold text-red-400">
                {config.mode === 'SURVIVAL' ? 'PTS' : 'J1'}
              </span>
              <span className="text-sm font-bold text-slate-100">
                {config.mode === 'SURVIVAL' ? hud.survivalPoints : hud.score1}
              </span>
            </div>
          </div>

          {/* Left Touch Controls by Active Mode */}
          {hud.pacmanActive ? (
            <div className="grid flex-1 grid-cols-3 grid-rows-3 place-items-center gap-1 py-1">
              <div />
              <button
                type="button"
                {...holdProps('up')}
                aria-label="Mover cima"
                className="flex h-full w-full items-center justify-center rounded-lg border border-yellow-500/50 bg-slate-900 text-yellow-300 active:bg-yellow-500/20"
              >
                <ChevronUp className="h-5 w-5" />
              </button>
              <div />
              <button
                type="button"
                {...holdProps('left')}
                aria-label="Mover esquerda"
                className="flex h-full w-full items-center justify-center rounded-lg border border-yellow-500/50 bg-slate-900 text-yellow-300 active:bg-yellow-500/20"
              >
                <ChevronLeft className="h-5 w-5" />
              </button>
              <div className="h-2.5 w-2.5 rounded-full bg-yellow-400/30" />
              <button
                type="button"
                {...holdProps('right')}
                aria-label="Mover direita"
                className="flex h-full w-full items-center justify-center rounded-lg border border-yellow-500/50 bg-slate-900 text-yellow-300 active:bg-yellow-500/20"
              >
                <ChevronRight className="h-5 w-5" />
              </button>
              <div />
              <button
                type="button"
                {...holdProps('down')}
                aria-label="Mover baixo"
                className="flex h-full w-full items-center justify-center rounded-lg border border-yellow-500/50 bg-slate-900 text-yellow-300 active:bg-yellow-500/20"
              >
                <ChevronDown className="h-5 w-5" />
              </button>
              <div />
            </div>
          ) : hud.tetrisActive ? (
            <div className="flex flex-1 flex-col gap-1.5">
              <div className="grid flex-1 grid-cols-2 gap-1">
                <button
                  type="button"
                  {...holdProps('left')}
                  aria-label="Mover esquerda"
                  className="flex items-center justify-center rounded-xl border border-slate-700 bg-slate-900 text-slate-200 active:bg-slate-800"
                >
                  <ChevronLeft className="h-5 w-5" />
                </button>
                <button
                  type="button"
                  {...holdProps('right')}
                  aria-label="Mover direita"
                  className="flex items-center justify-center rounded-xl border border-slate-700 bg-slate-900 text-slate-200 active:bg-slate-800"
                >
                  <ChevronRight className="h-5 w-5" />
                </button>
              </div>
              {isLocal2P && (
                <div className="grid h-12 grid-cols-2 gap-1">
                  <button
                    type="button"
                    {...pulseProps('rotate')}
                    aria-label="Girar peça J1"
                    className="flex items-center justify-center rounded-xl border border-cyan-500/60 bg-cyan-500/15 text-cyan-300 active:bg-cyan-500/25"
                  >
                    <RotateCw className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    {...pulseProps('smash')}
                    aria-label="Cair rápido J1"
                    className="flex items-center justify-center rounded-xl border border-amber-500/60 bg-amber-500/15 text-amber-300 active:bg-amber-500/25"
                  >
                    <Zap className="h-4 w-4" />
                  </button>
                </div>
              )}
              <button
                type="button"
                {...holdProps('down')}
                aria-label="Descer rápido"
                className="flex flex-1 items-center justify-center rounded-xl border border-slate-700 bg-slate-900 text-slate-200 active:bg-slate-800"
              >
                <ChevronDown className="h-6 w-6" />
              </button>
            </div>
          ) : (
            <div className="flex flex-1 flex-col gap-1.5">
              <button
                type="button"
                {...holdProps('up', true)}
                aria-label={hud.pinballActive ? 'Pá Superior' : 'Subir'}
                className="flex flex-1 flex-col items-center justify-center gap-0.5 rounded-xl border border-slate-700 bg-slate-900 text-slate-100 active:border-red-400 active:bg-red-500/15"
              >
                <ChevronUp className="h-6 w-6" />
                {!compactRail && (
                  <span className="text-[10px] font-semibold text-slate-300">
                    {hud.pinballActive ? 'Pá Sup' : 'Subir'}
                  </span>
                )}
              </button>

              {isLocal2P && (
                <button
                  type="button"
                  {...pulseProps('smash')}
                  aria-label={hud.pinballActive ? 'Ambas Pás J1' : 'Smash J1'}
                  className="flex h-12 items-center justify-center gap-1 rounded-xl border border-amber-500/60 bg-amber-500/15 text-xs font-bold text-amber-300 active:bg-amber-500/30"
                >
                  <Zap className="h-4 w-4" />
                </button>
              )}

              <button
                type="button"
                {...holdProps('down', true)}
                aria-label={hud.pinballActive ? 'Pá Inferior' : 'Descer'}
                className="flex flex-1 flex-col items-center justify-center gap-0.5 rounded-xl border border-slate-700 bg-slate-900 text-slate-100 active:border-red-400 active:bg-red-500/15"
              >
                <ChevronDown className="h-6 w-6" />
                {!compactRail && (
                  <span className="text-[10px] font-semibold text-slate-300">
                    {hud.pinballActive ? 'Pá Inf' : 'Descer'}
                  </span>
                )}
              </button>
            </div>
          )}
        </div>
      )}

      {/* CENTER PLAYFIELD CANVAS */}
      <div
        className={
          isMobileLayout
            ? 'relative flex h-full min-w-0 flex-1 items-center justify-center overflow-hidden bg-[#070B12]'
            : 'relative block rounded-xl border border-slate-800 bg-[#070B12] overflow-hidden'
        }
      >
        <canvas
          ref={canvasRef}
          width={COURT_WIDTH}
          height={COURT_HEIGHT}
          onMouseMove={(e) => handlePointerMove(e.clientX, e.clientY)}
          onMouseLeave={() => {
            pointerYRef.current = null;
          }}
          onTouchStart={(e) => {
            if (e.touches[0]) {
              handlePointerMove(e.touches[0].clientX, e.touches[0].clientY);
            }
          }}
          onTouchMove={(e) => {
            if (e.touches[0]) {
              handlePointerMove(e.touches[0].clientX, e.touches[0].clientY);
            }
          }}
          onTouchEnd={() => {
            pointerYRef.current = null;
          }}
          onClick={() => {
            if (!isMobileLayout && gameState === 'PLAYING' && config.mouseControlP1) {
              touchHoldRef.current.smash = true;
            }
          }}
          className={
            isMobileLayout
              ? 'block aspect-video max-h-full max-w-full touch-none select-none'
              : 'block h-auto w-full cursor-crosshair touch-none select-none'
          }
        />

        {/* Online Disconnected Overlay */}
        {onlineDisconnected && (
          <div className="absolute inset-0 flex items-center justify-center bg-slate-950/85 backdrop-blur-xs p-3">
            <div className="max-h-full w-full max-w-sm overflow-y-auto rounded-xl border border-slate-700 bg-[#111A2E] p-5 text-center">
              <h2 className="font-display text-2xl font-bold text-red-400 sm:text-3xl">
                Conexão Encerrada
              </h2>
              <p className="mt-2 text-xs text-slate-300 sm:text-sm">
                O outro jogador saiu da sala ou a conexão P2P foi interrompida.
              </p>
              <button
                type="button"
                onClick={onExitToMenu}
                className="mt-4 w-full rounded-lg bg-cyan-500 px-4 py-2.5 text-sm font-bold text-slate-950 hover:bg-cyan-400"
              >
                Voltar ao Menu
              </button>
            </div>
          </div>
        )}

        {/* Pause Overlay (hidden while mobile sidebar drawer is open) */}
        {!mobileDrawerOpen && !onlineDisconnected && gameState === 'PAUSED' && (
          <div className="absolute inset-0 flex items-center justify-center bg-slate-950/80 backdrop-blur-xs p-3">
            <div className="max-h-full w-full max-w-sm overflow-y-auto rounded-xl border border-slate-700 bg-[#111A2E] p-5 text-center">
              <h2 className="font-display text-2xl font-bold text-slate-100 sm:text-3xl">
                Partida Pausada
              </h2>
              <p className="mt-1 text-xs text-slate-400 sm:text-sm">
                {isOnlineGuest
                  ? 'Aguardando o anfitrião retomar a partida'
                  : isMobileLayout
                    ? 'Toque em Continuar para retornar à quadra'
                    : 'Pressione Esc ou P para retornar à quadra'}
              </p>

              <div className="mt-4 flex flex-col gap-2">
                {!isOnlineGuest && (
                  <>
                    <button
                      type="button"
                      onClick={handlePauseToggle}
                      className="w-full rounded-lg bg-cyan-500 px-4 py-2 text-sm font-bold text-slate-950 transition-colors hover:bg-cyan-400 whitespace-nowrap"
                    >
                      Continuar
                    </button>
                    <button
                      type="button"
                      onClick={handleRestartClick}
                      className="w-full rounded-lg border border-slate-700 bg-slate-900 px-4 py-2 text-sm font-medium text-slate-200 transition-colors hover:border-slate-500 whitespace-nowrap"
                    >
                      Reiniciar Partida
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={handleExitClick}
                  className="w-full rounded-lg px-4 py-1.5 text-sm font-medium text-slate-400 transition-colors hover:text-slate-200 whitespace-nowrap"
                >
                  Voltar ao Menu
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Game Over / Victory Overlay */}
        {!onlineDisconnected && gameState === 'GAME_OVER' && (
          <div className="absolute inset-0 flex items-center justify-center bg-slate-950/85 backdrop-blur-xs p-3">
            <div className="max-h-full w-full max-w-md overflow-y-auto rounded-xl border border-slate-700 bg-[#111A2E] p-4 sm:p-6">
              <div className="text-center">
                <p className="text-xs font-semibold text-emerald-400">
                  Fim de Partida
                </p>
                <h2 className="font-display mt-0.5 text-2xl font-bold text-slate-100 sm:text-4xl">
                  {config.mode === 'SURVIVAL'
                    ? `Pontuação: ${hud.survivalPoints}`
                    : hud.winner === 1
                      ? 'Jogador 1 Venceu'
                      : `${p2Label} Venceu`}
                </h2>
                <p className="font-mono-tabular mt-1 text-xs text-slate-400 sm:text-sm">
                  Placar final: {hud.score1} × {hud.score2} · Duração {formatDuration(hud.elapsedSeconds)}
                </p>
              </div>

              <div className="my-3 grid grid-cols-3 gap-2 border-y border-slate-800 py-2.5 text-center sm:my-5 sm:gap-3 sm:py-4">
                <div>
                  <div className="text-[11px] text-slate-400 sm:text-xs">Melhor Rali</div>
                  <div className="font-mono-tabular mt-0.5 text-base font-bold text-slate-100 sm:text-lg">
                    {hud.bestRally}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-slate-400 sm:text-xs">Vel. Máx.</div>
                  <div className="font-mono-tabular mt-0.5 text-base font-bold text-amber-400 sm:text-lg">
                    {hud.maxSpeedKmh} km/h
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-slate-400 sm:text-xs">Smashes</div>
                  <div className="font-mono-tabular mt-0.5 text-base font-bold text-cyan-400 sm:text-lg">
                    {hud.smashes1 + hud.smashes2}
                  </div>
                </div>
              </div>

              <div className="flex flex-col gap-2 sm:flex-row">
                {!isOnlineGuest && (
                  <button
                    type="button"
                    onClick={handleRestartClick}
                    className="flex flex-1 items-center justify-center gap-2 rounded-lg bg-cyan-500 px-4 py-2 text-sm font-bold text-slate-950 transition-colors hover:bg-cyan-400 whitespace-nowrap"
                  >
                    <RotateCcw className="h-4 w-4" />
                    <span>Jogar Novamente</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleExitClick}
                  className="flex-1 rounded-lg border border-slate-700 bg-slate-900 px-4 py-2 text-sm font-medium text-slate-200 transition-colors hover:border-slate-500 whitespace-nowrap"
                >
                  {isOnlineGuest ? 'Sair da Sala' : 'Configurar Modo'}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* MOBILE RIGHT CONTROL RAIL */}
      {isMobileLayout && (
        <div
          style={{ width: `${railWidth}px` }}
          className="flex h-full shrink-0 flex-col justify-between gap-2 border-l border-slate-800/80 bg-[#0B1120]/95 p-1.5"
        >
          {/* Top Bar: J2/CPU Score + Pause Button */}
          <div className="flex items-center justify-between gap-1">
            <div className="font-mono-tabular flex flex-col items-start pl-0.5 leading-none">
              <span className="text-[10px] font-bold text-blue-400">
                {config.mode === 'SURVIVAL'
                  ? 'VIDA'
                  : config.mode === 'LOCAL_2P' || config.mode === 'ONLINE_P2P'
                    ? 'J2'
                    : 'CPU'}
              </span>
              <span className="text-sm font-bold text-slate-100">
                {config.mode === 'SURVIVAL' ? `${hud.lives}/3` : hud.score2}
              </span>
            </div>

            {gameState !== 'GAME_OVER' && !isOnlineGuest ? (
              <button
                type="button"
                onClick={handlePauseToggle}
                aria-label={gameState === 'PAUSED' ? 'Continuar partida' : 'Pausar partida'}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-700/80 bg-slate-900 text-slate-100 active:scale-95"
              >
                {gameState === 'PAUSED' ? (
                  <Play className="h-4 w-4 fill-current text-cyan-400" />
                ) : (
                  <Pause className="h-4 w-4 text-amber-400" />
                )}
              </button>
            ) : (
              <div className="h-9 w-9" />
            )}
          </div>

          {/* Right Touch Controls by Active Mode */}
          {hud.pacmanActive ? (
            isLocal2P ? (
              <div className="grid flex-1 grid-cols-3 grid-rows-3 place-items-center gap-1 py-1">
                <div />
                <button
                  type="button"
                  {...holdProps('p2Up')}
                  aria-label="Fantasma cima"
                  className="flex h-full w-full items-center justify-center rounded-lg border border-blue-500/50 bg-slate-900 text-blue-300 active:bg-blue-500/20"
                >
                  <ChevronUp className="h-5 w-5" />
                </button>
                <div />
                <button
                  type="button"
                  {...holdProps('p2Left')}
                  aria-label="Fantasma esquerda"
                  className="flex h-full w-full items-center justify-center rounded-lg border border-blue-500/50 bg-slate-900 text-blue-300 active:bg-blue-500/20"
                >
                  <ChevronLeft className="h-5 w-5" />
                </button>
                <div className="h-2.5 w-2.5 rounded-full bg-blue-400/30" />
                <button
                  type="button"
                  {...holdProps('p2Right')}
                  aria-label="Fantasma direita"
                  className="flex h-full w-full items-center justify-center rounded-lg border border-blue-500/50 bg-slate-900 text-blue-300 active:bg-blue-500/20"
                >
                  <ChevronRight className="h-5 w-5" />
                </button>
                <div />
                <button
                  type="button"
                  {...holdProps('p2Down')}
                  aria-label="Fantasma baixo"
                  className="flex h-full w-full items-center justify-center rounded-lg border border-blue-500/50 bg-slate-900 text-blue-300 active:bg-blue-500/20"
                >
                  <ChevronDown className="h-5 w-5" />
                </button>
                <div />
              </div>
            ) : (
              <div className="flex flex-1 flex-col gap-1.5">
                <button
                  type="button"
                  {...holdProps('up')}
                  aria-label="Mover cima"
                  className="flex flex-1 items-center justify-center rounded-xl border border-yellow-500/50 bg-slate-900 text-yellow-300 active:bg-yellow-500/20"
                >
                  <ChevronUp className="h-6 w-6" />
                </button>
                <button
                  type="button"
                  {...holdProps('down')}
                  aria-label="Mover baixo"
                  className="flex flex-1 items-center justify-center rounded-xl border border-yellow-500/50 bg-slate-900 text-yellow-300 active:bg-yellow-500/20"
                >
                  <ChevronDown className="h-6 w-6" />
                </button>
              </div>
            )
          ) : hud.tetrisActive ? (
            isLocal2P ? (
              <div className="flex flex-1 flex-col gap-1.5">
                <div className="grid flex-1 grid-cols-2 gap-1">
                  <button
                    type="button"
                    {...holdProps('p2Left')}
                    aria-label="Mover esquerda J2"
                    className="flex items-center justify-center rounded-xl border border-blue-500/40 bg-slate-900 text-blue-200 active:bg-blue-500/20"
                  >
                    <ChevronLeft className="h-5 w-5" />
                  </button>
                  <button
                    type="button"
                    {...holdProps('p2Right')}
                    aria-label="Mover direita J2"
                    className="flex items-center justify-center rounded-xl border border-blue-500/40 bg-slate-900 text-blue-200 active:bg-blue-500/20"
                  >
                    <ChevronRight className="h-5 w-5" />
                  </button>
                </div>
                <div className="grid h-12 grid-cols-2 gap-1">
                  <button
                    type="button"
                    {...pulseProps('p2Rotate')}
                    aria-label="Girar peça J2"
                    className="flex items-center justify-center rounded-xl border border-cyan-500/60 bg-cyan-500/15 text-cyan-300 active:bg-cyan-500/25"
                  >
                    <RotateCw className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    {...pulseProps('p2Smash')}
                    aria-label="Cair rápido J2"
                    className="flex items-center justify-center rounded-xl border border-amber-500/60 bg-amber-500/15 text-amber-300 active:bg-amber-500/25"
                  >
                    <Zap className="h-4 w-4" />
                  </button>
                </div>
                <button
                  type="button"
                  {...holdProps('p2Down')}
                  aria-label="Descer rápido J2"
                  className="flex flex-1 items-center justify-center rounded-xl border border-blue-500/40 bg-slate-900 text-blue-200 active:bg-blue-500/20"
                >
                  <ChevronDown className="h-6 w-6" />
                </button>
              </div>
            ) : (
              <div className="flex flex-1 flex-col gap-1.5">
                <button
                  type="button"
                  {...pulseProps('rotate')}
                  aria-label="Girar peça"
                  className="flex flex-1 flex-col items-center justify-center gap-1 rounded-xl border border-cyan-500/60 bg-cyan-500/15 text-cyan-300 active:bg-cyan-500/30"
                >
                  <RotateCw className="h-6 w-6" />
                  {!compactRail && <span className="text-[10px] font-bold">Girar</span>}
                </button>
                <button
                  type="button"
                  {...pulseProps('smash')}
                  aria-label="Queda instantânea"
                  className="flex flex-1 flex-col items-center justify-center gap-1 rounded-xl border border-amber-500/60 bg-amber-500/15 text-amber-300 active:bg-amber-500/30"
                >
                  <Zap className="h-6 w-6" />
                  {!compactRail && <span className="text-[10px] font-bold">Cair</span>}
                </button>
              </div>
            )
          ) : isLocal2P ? (
            <div className="flex flex-1 flex-col gap-1.5">
              <button
                type="button"
                {...holdProps('p2Up')}
                aria-label={hud.pinballActive ? 'Pá Superior J2' : 'Subir J2'}
                className="flex flex-1 flex-col items-center justify-center gap-0.5 rounded-xl border border-slate-700 bg-slate-900 text-slate-100 active:border-blue-400 active:bg-blue-500/15"
              >
                <ChevronUp className="h-6 w-6" />
                {!compactRail && (
                  <span className="text-[10px] font-semibold text-blue-300">
                    {hud.pinballActive ? 'Pá Sup' : 'Subir'}
                  </span>
                )}
              </button>

              <button
                type="button"
                {...pulseProps('p2Smash')}
                aria-label={hud.pinballActive ? 'Ambas Pás J2' : 'Smash J2'}
                className="flex h-12 items-center justify-center gap-1 rounded-xl border border-amber-500/60 bg-amber-500/15 text-xs font-bold text-amber-300 active:bg-amber-500/30"
              >
                <Zap className="h-4 w-4" />
              </button>

              <button
                type="button"
                {...holdProps('p2Down')}
                aria-label={hud.pinballActive ? 'Pá Inferior J2' : 'Descer J2'}
                className="flex flex-1 flex-col items-center justify-center gap-0.5 rounded-xl border border-slate-700 bg-slate-900 text-slate-100 active:border-blue-400 active:bg-blue-500/15"
              >
                <ChevronDown className="h-6 w-6" />
                {!compactRail && (
                  <span className="text-[10px] font-semibold text-blue-300">
                    {hud.pinballActive ? 'Pá Inf' : 'Descer'}
                  </span>
                )}
              </button>
            </div>
          ) : (
            <div className="flex flex-1 flex-col gap-1.5">
              <button
                type="button"
                {...pulseProps('smash')}
                aria-label={hud.pinballActive ? 'Acionar ambas pás' : 'Golpe Smash'}
                className={`flex flex-1 flex-col items-center justify-center gap-1.5 rounded-xl border font-bold transition-colors active:scale-[0.98] ${
                  hud.pinballActive
                    ? 'border-cyan-400/70 bg-cyan-500/15 text-cyan-200 active:bg-cyan-500/30'
                    : hud.smashCharge1 >= 100
                      ? 'border-amber-400 bg-amber-500/20 text-amber-200 active:bg-amber-500/35'
                      : 'border-amber-500/40 bg-amber-500/10 text-amber-300/90 active:bg-amber-500/25'
                }`}
              >
                <Zap className="h-7 w-7" />
                <span className="text-xs tracking-wide uppercase">
                  {hud.pinballActive ? 'Ambas' : 'Smash'}
                </span>
                {!hud.pinballActive && (
                  <span className="font-mono-tabular text-[10px] opacity-80">
                    {hud.smashCharge1}%
                  </span>
                )}
              </button>
            </div>
          )}
        </div>
      )}

      {/* Mobile Slide-Out Options & Settings Sidebar Drawer */}
      {isMobileLayout && (
        <div
          aria-hidden={!mobileDrawerOpen}
          className={`absolute inset-0 z-50 ${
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
            className={`relative flex h-full w-[300px] max-w-[82%] flex-col border-r border-slate-800 bg-[#0B1120]/95 shadow-2xl backdrop-blur-md transition-transform duration-200 ${
              mobileDrawerOpen ? 'translate-x-0' : '-translate-x-full'
            }`}
          >
            <div className="flex items-center justify-between border-b border-slate-800 px-4 py-2.5">
              <h2 className="font-display text-xl font-bold tracking-tight text-slate-100">
                Opções da Partida
              </h2>
              <button
                type="button"
                onClick={handleCloseMobileDrawer}
                aria-label="Fechar barra lateral"
                className="flex h-10 w-10 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-800/70 hover:text-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto px-4 py-3">
              {/* Match Score & Stats */}
              <div className="space-y-2 border-b border-slate-800/80 pb-3">
                <div className="flex items-baseline justify-between">
                  <span className="text-xs font-semibold text-red-400">Jogador 1</span>
                  <span className="font-display text-2xl font-bold tabular-nums text-slate-100">
                    {config.mode === 'SURVIVAL' ? hud.survivalPoints : hud.score1}
                    <span className="mx-2 text-base text-slate-600">×</span>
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
                    className="flex min-h-[40px] w-full items-center justify-center gap-2 rounded-xl bg-cyan-500 px-4 py-2 text-sm font-bold text-slate-950 transition-colors hover:bg-cyan-400 whitespace-nowrap"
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
                    className="flex min-h-[40px] w-full items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-900 px-4 py-2 text-sm font-medium text-slate-200 transition-colors hover:border-slate-500 whitespace-nowrap"
                  >
                    <RotateCcw className="h-4 w-4 text-slate-400" />
                    <span>Reiniciar Partida</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={handleToggleFullscreen}
                  className="flex min-h-[40px] w-full items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-900 px-4 py-2 text-sm font-medium text-slate-200 transition-colors hover:border-slate-500 whitespace-nowrap"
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
                  className="flex min-h-[40px] w-full items-center justify-center gap-2 rounded-xl border border-slate-800 bg-slate-900/50 px-4 py-2 text-sm font-medium text-slate-300 transition-colors hover:border-slate-600 whitespace-nowrap"
                >
                  <ArrowLeft className="h-4 w-4 text-slate-400" />
                  <span>Voltar ao Menu Inicial</span>
                </button>
              </div>

              {/* Settings */}
              <div className="space-y-3 border-t border-slate-800/80 pt-3">
                <span className="block text-xs font-semibold text-slate-400">Configurações</span>

                <div>
                  <span className="mb-1.5 block text-xs text-slate-300">Visual da Quadra</span>
                  <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-slate-800 bg-slate-900 p-1">
                    <button
                      type="button"
                      onClick={() => onChangeConfig({ theme: 'ARCADE' })}
                      className={`flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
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
                      className={`flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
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
                      className="min-h-[34px] rounded-lg border border-slate-700 px-2.5 text-xs font-medium text-slate-200 hover:border-slate-500 whitespace-nowrap"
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
                    className={`min-h-[44px] rounded-xl border px-3 py-2 text-left text-xs transition-colors ${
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
                      className={`min-h-[44px] rounded-xl border px-3 py-2 text-left text-xs transition-colors ${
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
                  ? 'Pac-Man: use as setas nas laterais para comer todas as bolinhas.'
                  : hud.pinballActive
                    ? 'Pinball: acione Pá Sup./Inf. na esquerda ou Ambas na direita.'
                    : hud.tetrisActive
                      ? 'Tetris: mova na esquerda e gire ou derrube rápido na direita.'
                      : 'Dica: mova na lateral esquerda e dispare Smash na direita, ou arraste o dedo na quadra.'}
              </div>
            </div>
          </aside>
        </div>
      )}
    </section>
  );
}
