import { useCallback, useEffect, useRef, useState } from 'react';
import { GameCanvasView } from './components/GameCanvasView';
import {
  HistoryView,
  RulesView,
  SourceCodeView,
} from './components/SecondaryViews';
import { TitleMenu } from './components/TitleMenu';
import {
  ActiveTab,
  GameConfig,
  GameMode,
  GameState,
  MatchStats,
  OnlinePacket,
  OnlineRole,
  OnlineStatus,
  SavedMatchRecord,
  SpecialTestMode,
  WorldSnapshot,
} from './types/game';
import { OnlinePeerSession } from './utils/onlinePeer';
import { useMobileViewport } from './utils/useMobileViewport';

const STORAGE_KEY_HISTORY = 'pongo_arena_history_v1';
const STORAGE_KEY_CONFIG = 'pongo_arena_config_v1';

const DEFAULT_CONFIG: GameConfig = {
  mode: 'CPU',
  difficulty: 'TACTICAL',
  pointsToWin: 5,
  theme: 'ARCADE',
  powerUpsEnabled: true,
  mouseControlP1: true,
  soundEnabled: true,
  soundVolume: 0.7,
  local2PInput: 'KEYBOARD',
  gamepadMode: 'AUTO',
};

function loadSavedConfig(): GameConfig {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_CONFIG);
    if (!raw) return DEFAULT_CONFIG;
    return { ...DEFAULT_CONFIG, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_CONFIG;
  }
}

function loadSavedHistory(): SavedMatchRecord[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_HISTORY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export default function App() {
  const { isMobileLayout } = useMobileViewport();
  const [activeTab, setActiveTab] = useState<ActiveTab>('ARENA');
  const [gameState, setGameState] = useState<GameState>('TITLE_MENU');
  const [config, setConfig] = useState<GameConfig>(loadSavedConfig);
  const [history, setHistory] = useState<SavedMatchRecord[]>(loadSavedHistory);
  const [matchKey, setMatchKey] = useState(1);
  const [testMode, setTestMode] = useState<SpecialTestMode | null>(null);

  const [onlineStatus, setOnlineStatus] = useState<OnlineStatus>('IDLE');
  const [onlineMessage, setOnlineMessage] = useState('');
  const [onlineRoomCode, setOnlineRoomCode] = useState('');
  const [onlineRole, setOnlineRole] = useState<OnlineRole>('HOST');
  const [onlineLatencyMs, setOnlineLatencyMs] = useState<number | null>(null);

  const sessionRef = useRef<OnlinePeerSession | null>(null);
  const remoteGuestInputRef = useRef<{
    up: boolean;
    down: boolean;
    smash: boolean;
    left: boolean;
    right: boolean;
    rotate: boolean;
    softDrop: boolean;
    hardDrop: boolean;
  }>({
    up: false,
    down: false,
    smash: false,
    left: false,
    right: false,
    rotate: false,
    softDrop: false,
    hardDrop: false,
  });
  const pendingSnapshotRef = useRef<{
    snapshot: WorldSnapshot;
    gameState: GameState;
  } | null>(null);

  const configRef = useRef(config);
  configRef.current = config;

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_CONFIG, JSON.stringify(config));
    } catch {
      // Ignore storage quota errors
    }
  }, [config]);

  useEffect(() => {
    return () => {
      sessionRef.current?.destroy();
    };
  }, []);

  const handleUpdateConfig = useCallback((patch: Partial<GameConfig>) => {
    setConfig((prev) => ({ ...prev, ...patch }));
  }, []);

  const destroyOnlineSession = useCallback(() => {
    sessionRef.current?.destroy();
    sessionRef.current = null;
    setOnlineStatus('IDLE');
    setOnlineMessage('');
    setOnlineRoomCode('');
    setOnlineLatencyMs(null);
  }, []);

  const initOnlineSession = useCallback(
    (role: OnlineRole) => {
      sessionRef.current?.destroy();
      setOnlineRole(role);
      setOnlineLatencyMs(null);

      const session = new OnlinePeerSession({
        onStatusChange: (status, msg) => {
          setOnlineStatus(status);
          if (msg) setOnlineMessage(msg);

          if (status === 'CONNECTED' && role === 'HOST') {
            const cfg = configRef.current;
            session.send({
              type: 'CONFIG_SYNC',
              config: {
                pointsToWin: cfg.pointsToWin,
                powerUpsEnabled: cfg.powerUpsEnabled,
                theme: cfg.theme,
              },
            });
            session.send({ type: 'CONTROL', action: 'START' });
            setActiveTab('ARENA');
            setMatchKey((k) => k + 1);
            setGameState('PLAYING');
          }
        },
        onLatencyUpdate: (ms) => setOnlineLatencyMs(ms),
        onPacket: (packet: OnlinePacket) => {
          if (packet.type === 'GUEST_INPUT') {
            remoteGuestInputRef.current.up = packet.up;
            remoteGuestInputRef.current.down = packet.down;
            remoteGuestInputRef.current.left = Boolean(packet.left);
            remoteGuestInputRef.current.right = Boolean(packet.right);
            remoteGuestInputRef.current.softDrop = Boolean(packet.softDrop);
            if (packet.smash) {
              remoteGuestInputRef.current.smash = true;
            }
            if (packet.rotate) {
              remoteGuestInputRef.current.rotate = true;
            }
            if (packet.hardDrop) {
              remoteGuestInputRef.current.hardDrop = true;
            }
          } else if (packet.type === 'CONFIG_SYNC') {
            setConfig((prev) => ({
              ...prev,
              mode: 'ONLINE_P2P',
              pointsToWin: packet.config.pointsToWin,
              powerUpsEnabled: packet.config.powerUpsEnabled,
              theme: packet.config.theme,
            }));
          } else if (packet.type === 'SNAPSHOT') {
            pendingSnapshotRef.current = {
              snapshot: packet.snapshot,
              gameState: packet.gameState,
            };
          } else if (packet.type === 'CONTROL') {
            if (packet.action === 'START' || packet.action === 'RESTART') {
              setActiveTab('ARENA');
              setMatchKey((k) => k + 1);
              setGameState('PLAYING');
            } else if (packet.action === 'PAUSE') {
              setGameState('PAUSED');
            } else if (packet.action === 'RESUME') {
              setGameState('PLAYING');
            } else if (packet.action === 'EXIT') {
              destroyOnlineSession();
              setGameState('TITLE_MENU');
            }
          }
        },
      });

      sessionRef.current = session;
      return session;
    },
    [destroyOnlineSession]
  );

  const handleCreateOnlineRoom = useCallback(() => {
    const session = initOnlineSession('HOST');
    const code = session.createRoom();
    setOnlineRoomCode(code);
  }, [initOnlineSession]);

  const handleJoinOnlineRoom = useCallback(
    (rawCode: string) => {
      const session = initOnlineSession('GUEST');
      setOnlineRoomCode(rawCode.trim().toUpperCase());
      session.joinRoom(rawCode);
    },
    [initOnlineSession]
  );

  const handleStartGame = useCallback(
    (overrideMode?: GameMode) => {
      setTestMode(null);
      if (overrideMode) {
        setConfig((prev) => ({ ...prev, mode: overrideMode }));
      }
      const targetMode = overrideMode ?? configRef.current.mode;
      if (targetMode === 'ONLINE_P2P' && onlineStatus !== 'CONNECTED') {
        setActiveTab('ARENA');
        setGameState('TITLE_MENU');
        return;
      }
      setActiveTab('ARENA');
      setMatchKey((k) => k + 1);
      setGameState('PLAYING');
    },
    [onlineStatus]
  );

  const handleStartTestMode = useCallback(
    (selectedTest: SpecialTestMode, opponentMode: 'CPU' | 'LOCAL_2P') => {
      setTestMode(selectedTest);
      setConfig((prev) => ({
        ...prev,
        mode: opponentMode,
        powerUpsEnabled: true,
      }));
      setActiveTab('ARENA');
      setMatchKey((k) => k + 1);
      setGameState('PLAYING');
    },
    []
  );

  const handleExitToMenu = useCallback(() => {
    setTestMode(null);
    if (configRef.current.mode === 'ONLINE_P2P') {
      destroyOnlineSession();
    }
    setActiveTab('ARENA');
    setGameState('TITLE_MENU');
  }, [destroyOnlineSession]);

  const handleSendSnapshot = useCallback(
    (snapshot: WorldSnapshot, state: GameState) => {
      sessionRef.current?.send({ type: 'SNAPSHOT', snapshot, gameState: state });
    },
    []
  );

  const handleSendGuestInput = useCallback(
    (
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
    ) => {
      sessionRef.current?.send({
        type: 'GUEST_INPUT',
        up,
        down,
        smash,
        left: extra?.left,
        right: extra?.right,
        rotate: extra?.rotate,
        softDrop: extra?.softDrop,
        hardDrop: extra?.hardDrop,
      });
    },
    []
  );

  const handleSendOnlineControl = useCallback(
    (action: 'PAUSE' | 'RESUME' | 'RESTART' | 'EXIT') => {
      sessionRef.current?.send({ type: 'CONTROL', action });
    },
    []
  );

  const handleMatchComplete = useCallback(
    (stats: MatchStats, winner: 1 | 2) => {
      const winnerLabel =
        config.mode === 'SURVIVAL'
          ? `${stats.survivalPoints} pontos`
          : winner === 1
            ? 'Jogador 1 venceu'
            : config.mode === 'LOCAL_2P' || config.mode === 'ONLINE_P2P'
              ? 'Jogador 2 venceu'
              : 'CPU venceu';

      const record: SavedMatchRecord = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        timestamp: Date.now(),
        mode: config.mode,
        difficulty: config.difficulty,
        winnerLabel,
        score1: stats.score1,
        score2: stats.score2,
        survivalPoints: stats.survivalPoints,
        bestRally: stats.bestRally,
        maxSpeedKmh: stats.maxSpeedKmh,
        durationSeconds: Math.round(stats.elapsedSeconds),
      };

      setHistory((prev) => {
        const next = [record, ...prev].slice(0, 25);
        try {
          localStorage.setItem(STORAGE_KEY_HISTORY, JSON.stringify(next));
        } catch {
          // Ignore storage quota errors
        }
        return next;
      });
    },
    [config.difficulty, config.mode]
  );

  const handleClearHistory = useCallback(() => {
    setHistory([]);
    try {
      localStorage.removeItem(STORAGE_KEY_HISTORY);
    } catch {
      // Ignore storage errors
    }
  }, []);

  const handleSwitchToTui = useCallback(() => {
    setTestMode(null);
    handleUpdateConfig({ theme: 'TUI_CLASSIC', mode: 'CPU' });
    setActiveTab('ARENA');
    setMatchKey((k) => k + 1);
    setGameState('PLAYING');
  }, [handleUpdateConfig]);

  return (
    <div className="flex min-h-screen flex-col bg-[#0B1120] text-slate-100">
      <main className="flex-1">
        {activeTab === 'ARENA' && gameState === 'TITLE_MENU' && (
          <TitleMenu
            config={config}
            onlineStatus={onlineStatus}
            onlineMessage={onlineMessage}
            onlineRoomCode={onlineRoomCode}
            onlineRole={onlineRole}
            onChangeConfig={handleUpdateConfig}
            onStartGame={handleStartGame}
            onStartTestMode={handleStartTestMode}
            onCreateOnlineRoom={handleCreateOnlineRoom}
            onJoinOnlineRoom={handleJoinOnlineRoom}
            onCancelOnline={destroyOnlineSession}
            onOpenView={(tab) => setActiveTab(tab)}
          />
        )}

        {activeTab === 'ARENA' && gameState !== 'TITLE_MENU' && (
          <GameCanvasView
            config={config}
            gameState={gameState}
            matchKey={matchKey}
            testMode={testMode}
            onlineRole={onlineRole}
            onlineStatus={onlineStatus}
            onlineRoomCode={onlineRoomCode}
            onlineLatencyMs={onlineLatencyMs}
            remoteGuestInputRef={remoteGuestInputRef}
            pendingSnapshotRef={pendingSnapshotRef}
            onChangeConfig={handleUpdateConfig}
            onSetGameState={setGameState}
            onRestartMatch={() => {
              setMatchKey((k) => k + 1);
              setGameState('PLAYING');
            }}
            onExitToMenu={handleExitToMenu}
            onMatchComplete={handleMatchComplete}
            onSendSnapshot={handleSendSnapshot}
            onSendGuestInput={handleSendGuestInput}
            onSendOnlineControl={handleSendOnlineControl}
          />
        )}

        {activeTab === 'REGRAS' && (
          <RulesView onBack={() => setActiveTab('ARENA')} />
        )}

        {activeTab === 'HISTORICO' && (
          <HistoryView
            records={history}
            onClearHistory={handleClearHistory}
            onBack={() => setActiveTab('ARENA')}
          />
        )}

        {activeTab === 'CODIGO' && (
          <SourceCodeView
            onBack={() => setActiveTab('ARENA')}
            onSwitchToTui={handleSwitchToTui}
          />
        )}
      </main>

      {!(isMobileLayout && activeTab === 'ARENA' && gameState !== 'TITLE_MENU') && (
        <footer className="border-t border-slate-800/60 py-3.5 text-center text-xs text-slate-500">
          <span>Pongo Arena</span>
          <span aria-hidden="true" className="mx-2">·</span>
          <span>Reconstrução de MaikOFC/Jogo-Pongo_ELEUDSON</span>
        </footer>
      )}
    </div>
  );
}
