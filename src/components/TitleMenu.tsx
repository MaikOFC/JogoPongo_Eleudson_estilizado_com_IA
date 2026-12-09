import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  Check,
  Code2,
  Copy,
  Cpu,
  FlaskConical,
  Gamepad2,
  Globe,
  History,
  Keyboard,
  Loader2,
  Monitor,
  Play,
  Settings,
  Terminal,
  Users,
  Volume2,
  VolumeX,
  XCircle,
} from 'lucide-react';
import {
  COURT_HEIGHT,
  COURT_WIDTH,
  createInitialWorld,
  stepWorld,
} from '../engine/pongEngine';
import { renderWorld } from '../engine/pongRenderer';
import {
  Difficulty,
  GameConfig,
  OnlineRole,
  OnlineStatus,
  SpecialTestMode,
} from '../types/game';
import { getConnectedGamepads } from '../utils/gamepad';
import { soundFX } from '../utils/sound';
import { useMobileViewport } from '../utils/useMobileViewport';

type MenuStep =
  | 'ROOT'
  | 'START_TYPE'
  | 'ONLINE_MENU'
  | 'ONLINE_CREATE'
  | 'ONLINE_JOIN'
  | 'LOCAL_MENU'
  | 'LOCAL_CPU'
  | 'LOCAL_2P_INPUT'
  | 'LOCAL_2P_GAMEPAD'
  | 'TEST_MODES'
  | 'SETTINGS';

interface TitleMenuProps {
  config: GameConfig;
  onlineStatus: OnlineStatus;
  onlineMessage: string;
  onlineRoomCode: string;
  onlineRole: OnlineRole;
  onChangeConfig: (patch: Partial<GameConfig>) => void;
  onStartGame: (overrideMode?: GameConfig['mode']) => void;
  onStartTestMode: (testMode: SpecialTestMode, opponentMode: 'CPU' | 'LOCAL_2P') => void;
  onCreateOnlineRoom: () => void;
  onJoinOnlineRoom: (code: string) => void;
  onCancelOnline: () => void;
  onOpenView: (tab: 'REGRAS' | 'CODIGO' | 'HISTORICO') => void;
}

const DIFFICULTY_OPTIONS: Array<{ id: Difficulty; label: string }> = [
  { id: 'CASUAL', label: 'Casual' },
  { id: 'TACTICAL', label: 'Tático' },
  { id: 'UNBEATABLE', label: 'Imbatível' },
];

const POINTS_OPTIONS: Array<5 | 7 | 11> = [5, 7, 11];

export function TitleMenu({
  config,
  onlineStatus,
  onlineMessage,
  onlineRoomCode,
  onlineRole,
  onChangeConfig,
  onStartGame,
  onStartTestMode,
  onCreateOnlineRoom,
  onJoinOnlineRoom,
  onCancelOnline,
  onOpenView,
}: TitleMenuProps) {
  const { isMobileLayout, isPortrait } = useMobileViewport();
  const isCompactLandscape = isMobileLayout && !isPortrait;
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const configRef = useRef(config);
  configRef.current = config;

  const [step, setStep] = useState<MenuStep>('ROOT');
  const [joinCodeInput, setJoinCodeInput] = useState('');
  const [copied, setCopied] = useState(false);
  const [gamepadCount, setGamepadCount] = useState(0);
  const [testOpponent, setTestOpponent] = useState<'CPU' | 'LOCAL_2P'>(
    config.mode === 'LOCAL_2P' ? 'LOCAL_2P' : 'CPU'
  );

  // Sync audio volume & enabled state
  useEffect(() => {
    soundFX.setEnabled(config.soundEnabled);
    soundFX.setVolume(config.soundVolume);
  }, [config.soundEnabled, config.soundVolume]);

  // Detect Xbox / generic controllers dynamically
  useEffect(() => {
    const syncPads = () => {
      setGamepadCount(getConnectedGamepads().length);
    };
    syncPads();
    const interval = window.setInterval(syncPads, 800);
    window.addEventListener('gamepadconnected', syncPads);
    window.addEventListener('gamepaddisconnected', syncPads);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener('gamepadconnected', syncPads);
      window.removeEventListener('gamepaddisconnected', syncPads);
    };
  }, []);

  // Subtle attract-mode canvas background
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const world = createInitialWorld(configRef.current);
    world.serveTimer = 0.2;
    let rafId = 0;
    let lastTime = performance.now();
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const emptyInput = {
      p1Up: false,
      p1Down: false,
      p1Smash: false,
      p2Up: false,
      p2Down: false,
      p2Smash: false,
      pointerY: null,
    };

    const tick = (now: number) => {
      const dt = (now - lastTime) / 1000;
      lastTime = now;

      stepWorld(world, configRef.current, emptyInput, dt, true);
      renderWorld(ctx, world, configRef.current, reduceMotion);

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, []);

  const handleCopyCode = async () => {
    if (!onlineRoomCode) return;
    try {
      await navigator.clipboard.writeText(onlineRoomCode);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard errors
    }
  };

  const handleBack = (target: MenuStep) => {
    if (step === 'ONLINE_CREATE' || step === 'ONLINE_JOIN') {
      onCancelOnline();
    }
    setStep(target);
  };

  const volumePercent = Math.round(config.soundVolume * 100);

  return (
    <section
      className={`relative flex items-center justify-center overflow-hidden ${
        isMobileLayout
          ? 'min-h-[100dvh] px-3 py-3'
          : 'min-h-[calc(100vh-53px)] px-4 py-10'
      }`}
    >
      {/* Subtle Live Court Background */}
      <div className="pointer-events-none absolute inset-0 flex items-center justify-center opacity-25">
        <canvas
          ref={canvasRef}
          width={COURT_WIDTH}
          height={COURT_HEIGHT}
          className="h-full w-full max-w-6xl object-contain"
        />
      </div>
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#0B1120]/70 via-[#0B1120]/60 to-[#0B1120]/90" />

      {/* Centered Clean Menu Card */}
      <div
        className={`relative z-10 w-full overflow-y-auto rounded-2xl border border-slate-800 bg-[#111A2E]/95 shadow-2xl backdrop-blur-md ${
          isCompactLandscape
            ? 'max-h-[calc(100dvh-20px)] max-w-xl p-4'
            : isMobileLayout
              ? 'max-h-[calc(100dvh-24px)] max-w-md p-5'
              : 'max-w-md p-7 sm:p-8'
        }`}
      >
        {/* STEP 0: ROOT MENU */}
        {step === 'ROOT' && (
          <div className={isCompactLandscape ? 'space-y-3.5' : 'space-y-6'}>
            <div className="text-center">
              <p className="text-xs font-medium text-slate-400">
                MaikOFC · Jogo-Pongo_ELEUDSON
              </p>
              <h1
                className={`font-display mt-1 font-bold tracking-tight text-slate-100 ${
                  isCompactLandscape ? 'text-3xl' : 'text-5xl'
                }`}
              >
                Pongo Arena
              </h1>
            </div>

            <div className="space-y-2.5">
              <button
                type="button"
                onClick={() => setStep('START_TYPE')}
                className={`flex w-full items-center justify-center gap-2.5 rounded-xl bg-cyan-500 px-5 text-base font-bold text-slate-950 transition-colors duration-150 hover:bg-cyan-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300 ${
                  isCompactLandscape ? 'py-2.5' : 'py-3.5'
                }`}
              >
                <Play className="h-5 w-5 fill-current" />
                <span>Iniciar</span>
              </button>

              <div
                className={
                  isCompactLandscape ? 'grid grid-cols-2 gap-2' : 'space-y-3'
                }
              >
                <button
                  type="button"
                  onClick={() => setStep('SETTINGS')}
                  className={`flex w-full items-center justify-center gap-2 rounded-xl border border-slate-700/80 bg-slate-900/70 px-4 text-sm font-semibold text-slate-200 transition-colors duration-150 hover:border-slate-500 hover:bg-slate-800/80 ${
                    isCompactLandscape ? 'py-2.5' : 'py-3'
                  }`}
                >
                  <Settings className="h-4 w-4 text-slate-400" />
                  <span>Configurações</span>
                </button>

                <button
                  type="button"
                  onClick={() => onOpenView('CODIGO')}
                  className={`flex w-full items-center justify-center gap-2 rounded-xl border border-slate-700/80 bg-slate-900/70 px-4 text-sm font-semibold text-slate-200 transition-colors duration-150 hover:border-slate-500 hover:bg-slate-800/80 ${
                    isCompactLandscape ? 'py-2.5' : 'py-3'
                  }`}
                >
                  <Code2 className="h-4 w-4 text-slate-400" />
                  <span>Código C</span>
                </button>

                <button
                  type="button"
                  onClick={() => onOpenView('REGRAS')}
                  className={`flex w-full items-center justify-center gap-2 rounded-xl border border-slate-700/80 bg-slate-900/70 px-4 text-sm font-semibold text-slate-200 transition-colors duration-150 hover:border-slate-500 hover:bg-slate-800/80 ${
                    isCompactLandscape ? 'py-2.5' : 'py-3'
                  }`}
                >
                  <BookOpen className="h-4 w-4 text-slate-400" />
                  <span>Regras</span>
                </button>

                <button
                  type="button"
                  onClick={() => setStep('TEST_MODES')}
                  className={`flex w-full items-center justify-center gap-2 rounded-xl border border-slate-700/80 bg-slate-900/70 px-4 text-sm font-semibold text-slate-200 transition-colors duration-150 hover:border-slate-500 hover:bg-slate-800/80 ${
                    isCompactLandscape ? 'py-2.5' : 'py-3'
                  }`}
                >
                  <FlaskConical className="h-4 w-4 text-slate-400" />
                  <span>{isCompactLandscape ? 'Modos Especiais' : 'Modo de Teste (Modos Especiais)'}</span>
                </button>
              </div>
            </div>

            <div className="border-t border-slate-800/80 pt-3 text-center">
              <button
                type="button"
                onClick={() => onOpenView('HISTORICO')}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 transition-colors hover:text-cyan-300"
              >
                <History className="h-3.5 w-3.5" />
                <span>Histórico de Partidas</span>
              </button>
            </div>
          </div>
        )}

        {/* STEP 1: ONLINE OR LOCAL */}
        {step === 'START_TYPE' && (
          <div className="space-y-5">
            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={() => handleBack('ROOT')}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 hover:text-slate-100"
              >
                <ArrowLeft className="h-4 w-4" />
                <span>Voltar</span>
              </button>
              <h2 className="font-display text-2xl font-bold text-slate-100">
                Escolha o Modo
              </h2>
              <span className="w-12" />
            </div>

            <div className="space-y-3">
              <button
                type="button"
                onClick={() => {
                  onChangeConfig({ mode: 'ONLINE_P2P' });
                  setStep('ONLINE_MENU');
                }}
                className="flex w-full items-center justify-between rounded-xl border border-slate-700 bg-slate-900/70 px-4 py-4 text-left transition-colors hover:border-cyan-400 hover:bg-cyan-500/10"
              >
                <div className="flex items-center gap-3">
                  <Globe className="h-5 w-5 text-cyan-400" />
                  <div>
                    <div className="text-base font-bold text-slate-100">Online</div>
                    <div className="text-xs text-slate-400">
                      Jogar à distância por código de sala
                    </div>
                  </div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setStep('LOCAL_MENU')}
                className="flex w-full items-center justify-between rounded-xl border border-slate-700 bg-slate-900/70 px-4 py-4 text-left transition-colors hover:border-cyan-400 hover:bg-cyan-500/10"
              >
                <div className="flex items-center gap-3">
                  <Gamepad2 className="h-5 w-5 text-emerald-400" />
                  <div>
                    <div className="text-base font-bold text-slate-100">Local</div>
                    <div className="text-xs text-slate-400">
                      Contra a CPU ou 2 jogadores no mesmo aparelho
                    </div>
                  </div>
                </div>
              </button>
            </div>
          </div>
        )}

        {/* STEP 2A: ONLINE MENU (Criar Sala / Entrar na Sala) */}
        {step === 'ONLINE_MENU' && (
          <div className="space-y-5">
            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={() => handleBack('START_TYPE')}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 hover:text-slate-100"
              >
                <ArrowLeft className="h-4 w-4" />
                <span>Voltar</span>
              </button>
              <h2 className="font-display text-2xl font-bold text-slate-100">
                Modo Online
              </h2>
              <span className="w-12" />
            </div>

            <div className="space-y-3">
              <button
                type="button"
                onClick={() => {
                  onChangeConfig({ mode: 'ONLINE_P2P' });
                  setStep('ONLINE_CREATE');
                  onCreateOnlineRoom();
                }}
                className="flex w-full flex-col rounded-xl border border-slate-700 bg-slate-900/70 px-4 py-4 text-left transition-colors hover:border-cyan-400 hover:bg-cyan-500/10"
              >
                <span className="text-base font-bold text-slate-100">Criar Sala</span>
                <span className="mt-0.5 text-xs text-slate-400">
                  Gera um código único para compartilhar com seu amigo
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  onChangeConfig({ mode: 'ONLINE_P2P' });
                  setStep('ONLINE_JOIN');
                }}
                className="flex w-full flex-col rounded-xl border border-slate-700 bg-slate-900/70 px-4 py-4 text-left transition-colors hover:border-cyan-400 hover:bg-cyan-500/10"
              >
                <span className="text-base font-bold text-slate-100">Entrar na Sala</span>
                <span className="mt-0.5 text-xs text-slate-400">
                  Digite o código de uma sala já criada
                </span>
              </button>
            </div>
          </div>
        )}

        {/* STEP 2A-1: ONLINE CREATE */}
        {step === 'ONLINE_CREATE' && (
          <div className="space-y-5">
            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={() => handleBack('ONLINE_MENU')}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 hover:text-slate-100"
              >
                <ArrowLeft className="h-4 w-4" />
                <span>Voltar</span>
              </button>
              <h2 className="font-display text-2xl font-bold text-slate-100">
                Criar Sala
              </h2>
              <span className="w-12" />
            </div>

            <div>
              <span className="block text-xs font-semibold text-slate-300">
                Pontos para vencer
              </span>
              <div className="mt-2 flex rounded-lg border border-slate-800 bg-slate-900 p-1">
                {POINTS_OPTIONS.map((pts) => (
                  <button
                    key={pts}
                    type="button"
                    onClick={() => onChangeConfig({ pointsToWin: pts })}
                    className={`flex-1 rounded-md py-1.5 text-xs font-medium tabular-nums transition-colors ${
                      config.pointsToWin === pts
                        ? 'bg-slate-700 text-slate-100'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {pts} pts
                  </button>
                ))}
              </div>
            </div>

            {onlineRoomCode && (
              <div className="flex items-center justify-between rounded-xl border border-slate-700 bg-slate-950 px-4 py-3">
                <div>
                  <div className="text-[11px] text-slate-400">Código da Sala</div>
                  <div className="font-mono-tabular text-2xl font-bold tracking-wider text-cyan-300">
                    {onlineRoomCode}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleCopyCode}
                  className="flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-xs font-medium text-slate-200 hover:border-slate-500"
                >
                  {copied ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-400" />
                      <span>Copiado</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      <span>Copiar</span>
                    </>
                  )}
                </button>
              </div>
            )}

            <div className="rounded-lg border border-slate-800 bg-slate-900/70 px-3.5 py-2.5 text-xs">
              {onlineStatus === 'ERROR' ? (
                <div className="flex items-center justify-between gap-2 text-red-400">
                  <span className="flex items-center gap-1.5">
                    <XCircle className="h-4 w-4 shrink-0" />
                    <span>{onlineMessage}</span>
                  </span>
                  <button
                    type="button"
                    onClick={onCreateOnlineRoom}
                    className="font-semibold text-cyan-300 hover:underline"
                  >
                    Tentar
                  </button>
                </div>
              ) : (
                <span className="flex items-center gap-2 text-slate-300">
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-cyan-400" />
                  <span>{onlineMessage || 'Abrindo sala P2P...'}</span>
                </span>
              )}
            </div>
          </div>
        )}

        {/* STEP 2A-2: ONLINE JOIN */}
        {step === 'ONLINE_JOIN' && (
          <div className="space-y-5">
            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={() => handleBack('ONLINE_MENU')}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 hover:text-slate-100"
              >
                <ArrowLeft className="h-4 w-4" />
                <span>Voltar</span>
              </button>
              <h2 className="font-display text-2xl font-bold text-slate-100">
                Entrar na Sala
              </h2>
              <span className="w-12" />
            </div>

            <div className="space-y-3">
              <label className="block text-xs font-semibold text-slate-300">
                Código da Sala
              </label>
              <input
                type="text"
                value={joinCodeInput}
                onChange={(e) => setJoinCodeInput(e.target.value.toUpperCase())}
                placeholder="Ex: PONGO-4829"
                maxLength={12}
                className="font-mono-tabular w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 text-center text-lg font-bold tracking-wider text-slate-100 placeholder:text-slate-600 focus:border-cyan-400 focus:outline-none"
              />

              <button
                type="button"
                disabled={onlineStatus === 'CONNECTING'}
                onClick={() => onJoinOnlineRoom(joinCodeInput)}
                className="w-full rounded-xl bg-cyan-500 px-4 py-3 text-sm font-bold text-slate-950 transition-colors hover:bg-cyan-400 disabled:opacity-50"
              >
                {onlineStatus === 'CONNECTING' ? 'Conectando...' : 'Conectar na Sala'}
              </button>

              {onlineMessage && onlineRole === 'GUEST' && (
                <p
                  className={`text-center text-xs ${
                    onlineStatus === 'ERROR' ? 'text-red-400' : 'text-slate-300'
                  }`}
                >
                  {onlineMessage}
                </p>
              )}
            </div>
          </div>
        )}

        {/* STEP 2B: LOCAL MENU (Contra CPU / Contra Outro Player) */}
        {step === 'LOCAL_MENU' && (
          <div className="space-y-5">
            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={() => handleBack('START_TYPE')}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 hover:text-slate-100"
              >
                <ArrowLeft className="h-4 w-4" />
                <span>Voltar</span>
              </button>
              <h2 className="font-display text-2xl font-bold text-slate-100">
                Partida Local
              </h2>
              <span className="w-12" />
            </div>

            <div className="space-y-3">
              <button
                type="button"
                onClick={() => {
                  onChangeConfig({ mode: 'CPU' });
                  setStep('LOCAL_CPU');
                }}
                className="flex w-full items-center gap-3 rounded-xl border border-slate-700 bg-slate-900/70 px-4 py-4 text-left transition-colors hover:border-cyan-400 hover:bg-cyan-500/10"
              >
                <Cpu className="h-5 w-5 text-cyan-400" />
                <div>
                  <div className="text-base font-bold text-slate-100">Contra CPU</div>
                  <div className="text-xs text-slate-400">
                    Desafie a inteligência artificial em 3 níveis
                  </div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  onChangeConfig({ mode: 'LOCAL_2P' });
                  setStep('LOCAL_2P_INPUT');
                }}
                className="flex w-full items-center gap-3 rounded-xl border border-slate-700 bg-slate-900/70 px-4 py-4 text-left transition-colors hover:border-cyan-400 hover:bg-cyan-500/10"
              >
                <Users className="h-5 w-5 text-emerald-400" />
                <div>
                  <div className="text-base font-bold text-slate-100">
                    Contra Outro Player
                  </div>
                  <div className="text-xs text-slate-400">
                    Escolha jogar no teclado ou com controle físico
                  </div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => onStartGame('SURVIVAL')}
                className="flex w-full items-center justify-between rounded-xl border border-slate-800 bg-slate-900/40 px-4 py-3 text-left transition-colors hover:border-slate-600"
              >
                <span className="text-sm font-semibold text-slate-200">
                  Modo Sobrevivência
                </span>
                <span className="text-xs text-slate-400">3 vidas · rali infinito</span>
              </button>
            </div>
          </div>
        )}

        {/* STEP 2B-1: LOCAL VS CPU */}
        {step === 'LOCAL_CPU' && (
          <div className="space-y-5">
            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={() => handleBack('LOCAL_MENU')}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 hover:text-slate-100"
              >
                <ArrowLeft className="h-4 w-4" />
                <span>Voltar</span>
              </button>
              <h2 className="font-display text-2xl font-bold text-slate-100">
                Contra CPU
              </h2>
              <span className="w-12" />
            </div>

            <div>
              <span className="block text-xs font-semibold text-slate-300">
                Dificuldade
              </span>
              <div className="mt-2 flex rounded-lg border border-slate-800 bg-slate-900 p-1">
                {DIFFICULTY_OPTIONS.map((d) => (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => onChangeConfig({ difficulty: d.id })}
                    className={`flex-1 rounded-md py-2 text-xs font-medium transition-colors ${
                      config.difficulty === d.id
                        ? 'bg-slate-700 text-slate-100'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {d.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <span className="block text-xs font-semibold text-slate-300">
                Pontos para vencer
              </span>
              <div className="mt-2 flex rounded-lg border border-slate-800 bg-slate-900 p-1">
                {POINTS_OPTIONS.map((pts) => (
                  <button
                    key={pts}
                    type="button"
                    onClick={() => onChangeConfig({ pointsToWin: pts })}
                    className={`flex-1 rounded-md py-2 text-xs font-medium tabular-nums transition-colors ${
                      config.pointsToWin === pts
                        ? 'bg-slate-700 text-slate-100'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {pts} pts
                  </button>
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={() => onStartGame('CPU')}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-cyan-500 px-5 py-3 text-base font-bold text-slate-950 transition-colors hover:bg-cyan-400"
            >
              <Play className="h-4 w-4 fill-current" />
              <span>Começar Partida</span>
            </button>
          </div>
        )}

        {/* STEP 2B-2: LOCAL 2P - KEYBOARD OR CONTROLLER */}
        {step === 'LOCAL_2P_INPUT' && (
          <div className="space-y-5">
            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={() => handleBack('LOCAL_MENU')}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 hover:text-slate-100"
              >
                <ArrowLeft className="h-4 w-4" />
                <span>Voltar</span>
              </button>
              <h2 className="font-display text-2xl font-bold text-slate-100">
                2 Jogadores
              </h2>
              <span className="w-12" />
            </div>

            <p className="text-center text-xs text-slate-400">
              Como vocês querem jogar localmente?
            </p>

            <div className="space-y-3">
              <button
                type="button"
                onClick={() => {
                  onChangeConfig({ mode: 'LOCAL_2P', local2PInput: 'KEYBOARD' });
                  onStartGame('LOCAL_2P');
                }}
                className="flex w-full items-center gap-3 rounded-xl border border-slate-700 bg-slate-900/70 px-4 py-4 text-left transition-colors hover:border-cyan-400 hover:bg-cyan-500/10"
              >
                <Keyboard className="h-5 w-5 text-cyan-400" />
                <div>
                  <div className="text-base font-bold text-slate-100">Teclado</div>
                  <div className="text-xs text-slate-400">
                    J1: W / S + Espaço · J2: ↑ / ↓ ou I / K + Enter
                  </div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  onChangeConfig({ mode: 'LOCAL_2P', local2PInput: 'GAMEPAD' });
                  setStep('LOCAL_2P_GAMEPAD');
                }}
                className="flex w-full items-center justify-between rounded-xl border border-slate-700 bg-slate-900/70 px-4 py-4 text-left transition-colors hover:border-cyan-400 hover:bg-cyan-500/10"
              >
                <div className="flex items-center gap-3">
                  <Gamepad2 className="h-5 w-5 text-emerald-400" />
                  <div>
                    <div className="text-base font-bold text-slate-100">Controle</div>
                    <div className="text-xs text-slate-400">
                      Xbox ou genérico (dividido ou separado)
                    </div>
                  </div>
                </div>
                <span className="font-mono-tabular text-xs text-slate-400">
                  {gamepadCount} conectado(s)
                </span>
              </button>
            </div>
          </div>
        )}

        {/* STEP 2B-3: LOCAL 2P CONTROLLER SUB-CHOICE (DIVIDIDO OU SEPARADO) */}
        {step === 'LOCAL_2P_GAMEPAD' && (
          <div className="space-y-5">
            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={() => handleBack('LOCAL_2P_INPUT')}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 hover:text-slate-100"
              >
                <ArrowLeft className="h-4 w-4" />
                <span>Voltar</span>
              </button>
              <h2 className="font-display text-2xl font-bold text-slate-100">
                Modo do Controle
              </h2>
              <span className="w-12" />
            </div>

            <div className="rounded-lg border border-slate-800 bg-slate-900/60 px-3 py-2 text-center text-xs text-slate-300">
              Controles detectados:{' '}
              <span className="font-mono-tabular font-bold text-cyan-300">
                {gamepadCount}
              </span>
              {gamepadCount === 0 && (
                <span className="block mt-0.5 text-[11px] text-slate-400">
                  Conecte o controle e pressione qualquer botão para ativar
                </span>
              )}
            </div>

            <div className="space-y-2.5">
              <button
                type="button"
                onClick={() => onChangeConfig({ gamepadMode: 'SPLIT_1P_2P' })}
                className={`w-full rounded-xl border px-4 py-3.5 text-left transition-colors ${
                  config.gamepadMode === 'SPLIT_1P_2P' ||
                  (config.gamepadMode === 'AUTO' && gamepadCount <= 1)
                    ? 'border-cyan-400 bg-cyan-500/10'
                    : 'border-slate-700 bg-slate-900/70 hover:border-slate-500'
                }`}
              >
                <div className="text-sm font-bold text-slate-100">
                  Controle Dividido (1 controle)
                </div>
                <div className="mt-0.5 text-xs text-slate-400">
                  Metade esquerda (J1: Stick Esq / D-Pad + LB) · Metade direita (J2: Stick Dir / Y·A + RB)
                </div>
              </button>

              <button
                type="button"
                onClick={() => onChangeConfig({ gamepadMode: 'DUAL_CONTROLLERS' })}
                className={`w-full rounded-xl border px-4 py-3.5 text-left transition-colors ${
                  config.gamepadMode === 'DUAL_CONTROLLERS' ||
                  (config.gamepadMode === 'AUTO' && gamepadCount >= 2)
                    ? 'border-cyan-400 bg-cyan-500/10'
                    : 'border-slate-700 bg-slate-900/70 hover:border-slate-500'
                }`}
              >
                <div className="text-sm font-bold text-slate-100">
                  Controles Separados (2 controles)
                </div>
                <div className="mt-0.5 text-xs text-slate-400">
                  Controle 1 movimenta o Jogador 1 · Controle 2 movimenta o Jogador 2
                </div>
              </button>
            </div>

            <div>
              <span className="block text-xs font-semibold text-slate-300">
                Pontos para vencer
              </span>
              <div className="mt-2 flex rounded-lg border border-slate-800 bg-slate-900 p-1">
                {POINTS_OPTIONS.map((pts) => (
                  <button
                    key={pts}
                    type="button"
                    onClick={() => onChangeConfig({ pointsToWin: pts })}
                    className={`flex-1 rounded-md py-1.5 text-xs font-medium tabular-nums transition-colors ${
                      config.pointsToWin === pts
                        ? 'bg-slate-700 text-slate-100'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {pts} pts
                  </button>
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={() => onStartGame('LOCAL_2P')}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-cyan-500 px-5 py-3 text-base font-bold text-slate-950 transition-colors hover:bg-cyan-400"
            >
              <Play className="h-4 w-4 fill-current" />
              <span>Começar Partida</span>
            </button>
          </div>
        )}

        {/* TEST MODES SCREEN (PINBALL, TETRIS, PAC-MAN, POWER-UPS) */}
        {step === 'TEST_MODES' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={() => handleBack('ROOT')}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 hover:text-slate-100"
              >
                <ArrowLeft className="h-4 w-4" />
                <span>Voltar</span>
              </button>
              <h2 className="font-display text-2xl font-bold text-slate-100">
                Modo de Teste
              </h2>
              <span className="w-12" />
            </div>

            <div className="flex rounded-lg border border-slate-800 bg-slate-900 p-1">
              <button
                type="button"
                onClick={() => setTestOpponent('CPU')}
                className={`flex-1 rounded-md py-1.5 text-xs font-semibold transition-colors ${
                  testOpponent === 'CPU'
                    ? 'bg-slate-700 text-slate-100'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Contra CPU
              </button>
              <button
                type="button"
                onClick={() => setTestOpponent('LOCAL_2P')}
                className={`flex-1 rounded-md py-1.5 text-xs font-semibold transition-colors ${
                  testOpponent === 'LOCAL_2P'
                    ? 'bg-slate-700 text-slate-100'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                2 Jogadores (Local)
              </button>
            </div>

            {testOpponent === 'CPU' && (
              <div className="flex rounded-lg border border-slate-800 bg-slate-900/70 p-1">
                {DIFFICULTY_OPTIONS.map((d) => (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => onChangeConfig({ difficulty: d.id })}
                    className={`flex-1 rounded-md py-1 text-[11px] font-medium transition-colors ${
                      config.difficulty === d.id
                        ? 'bg-slate-700 text-cyan-300'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {d.label}
                  </button>
                ))}
              </div>
            )}

            <div className="space-y-2.5">
              <button
                type="button"
                onClick={() => onStartTestMode('PINBALL_MODE', testOpponent)}
                className="flex w-full items-center justify-between rounded-xl border border-slate-700 bg-slate-900/80 px-4 py-3 text-left transition-colors hover:border-slate-300 hover:bg-slate-800/80"
              >
                <div>
                  <div className="text-sm font-bold text-slate-100">
                    ⚪ Testar Modo Pinball
                  </div>
                  <div className="text-xs text-slate-400">
                    Gravidade dupla + obstáculos geométricos + pás laterais
                  </div>
                </div>
                <Play className="h-4 w-4 shrink-0 text-slate-300" />
              </button>

              <button
                type="button"
                onClick={() => onStartTestMode('TETRIS_DUEL', testOpponent)}
                className="flex w-full items-center justify-between rounded-xl border border-purple-500/40 bg-slate-900/80 px-4 py-3 text-left transition-colors hover:border-purple-400 hover:bg-purple-500/10"
              >
                <div>
                  <div className="text-sm font-bold text-purple-300">
                    ▦ Testar Duelo de Tetris
                  </div>
                  <div className="text-xs text-slate-400">
                    Disputa direta em dois tabuleiros com próxima peça
                  </div>
                </div>
                <Play className="h-4 w-4 shrink-0 text-purple-300" />
              </button>

              <button
                type="button"
                onClick={() => onStartTestMode('PACMAN_DUEL', testOpponent)}
                className="flex w-full items-center justify-between rounded-xl border border-yellow-500/40 bg-slate-900/80 px-4 py-3 text-left transition-colors hover:border-yellow-400 hover:bg-yellow-500/10"
              >
                <div>
                  <div className="text-sm font-bold text-yellow-300">
                    ᗧ Testar Duelo Pac-Man
                  </div>
                  <div className="text-xs text-slate-400">
                    Labirinto com túnel e raio exclusivo do fantasma
                  </div>
                </div>
                <Play className="h-4 w-4 shrink-0 text-yellow-300" />
              </button>

              <button
                type="button"
                onClick={() => onStartTestMode('ALL_POWERUPS', testOpponent)}
                className="flex w-full items-center justify-between rounded-xl border border-cyan-500/40 bg-slate-900/80 px-4 py-3 text-left transition-colors hover:border-cyan-400 hover:bg-cyan-500/10"
              >
                <div>
                  <div className="text-sm font-bold text-cyan-300">
                    ⚡ Testar Orbes de Power-Up
                  </div>
                  <div className="text-xs text-slate-400">
                    Inicia já com orbes na quadra e respawn acelerado
                  </div>
                </div>
                <Play className="h-4 w-4 shrink-0 text-cyan-300" />
              </button>
            </div>
          </div>
        )}

        {/* SETTINGS SCREEN (WITH SOUND VOLUME BAR) */}
        {step === 'SETTINGS' && (
          <div className="space-y-5">
            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={() => handleBack('ROOT')}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 hover:text-slate-100"
              >
                <ArrowLeft className="h-4 w-4" />
                <span>Voltar</span>
              </button>
              <h2 className="font-display text-2xl font-bold text-slate-100">
                Configurações
              </h2>
              <span className="w-12" />
            </div>

            {/* Volume Slider Bar */}
            <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-4">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2 text-sm font-semibold text-slate-200">
                  {config.soundEnabled && volumePercent > 0 ? (
                    <Volume2 className="h-4 w-4 text-cyan-400" />
                  ) : (
                    <VolumeX className="h-4 w-4 text-slate-500" />
                  )}
                  <span>Volume do Som</span>
                </span>
                <div className="flex items-center gap-2">
                  <span className="font-mono-tabular text-xs font-semibold text-cyan-300">
                    {config.soundEnabled ? `${volumePercent}%` : 'Mudo'}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      onChangeConfig({ soundEnabled: !config.soundEnabled })
                    }
                    className="rounded-md border border-slate-700 px-2 py-0.5 text-[11px] text-slate-300 hover:border-slate-500"
                  >
                    {config.soundEnabled ? 'Silenciar' : 'Ativar'}
                  </button>
                </div>
              </div>

              <input
                type="range"
                min={0}
                max={100}
                value={config.soundEnabled ? volumePercent : 0}
                aria-label="Volume do som"
                onChange={(e) => {
                  const val = Number(e.target.value) / 100;
                  onChangeConfig({
                    soundVolume: val,
                    soundEnabled: val > 0,
                  });
                  soundFX.setEnabled(val > 0);
                  soundFX.setVolume(val);
                }}
                onMouseUp={() => soundFX.playUiBlip()}
                onTouchEnd={() => soundFX.playUiBlip()}
                className="mt-3 h-2 w-full cursor-pointer accent-cyan-400"
              />
            </div>

            {/* Visual Theme */}
            <div>
              <span className="block text-xs font-semibold text-slate-300">
                Visual da Quadra
              </span>
              <div className="mt-2 grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => onChangeConfig({ theme: 'ARCADE' })}
                  className={`flex items-center justify-center gap-2 rounded-lg border py-2.5 text-xs font-semibold transition-colors ${
                    config.theme === 'ARCADE'
                      ? 'border-cyan-400 bg-cyan-500/10 text-slate-100'
                      : 'border-slate-700 bg-slate-900/60 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <Monitor className="h-4 w-4" />
                  <span>Arcade HD</span>
                </button>
                <button
                  type="button"
                  onClick={() => onChangeConfig({ theme: 'TUI_CLASSIC' })}
                  className={`flex items-center justify-center gap-2 rounded-lg border py-2.5 text-xs font-semibold transition-colors ${
                    config.theme === 'TUI_CLASSIC'
                      ? 'border-cyan-400 bg-cyan-500/10 text-slate-100'
                      : 'border-slate-700 bg-slate-900/60 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <Terminal className="h-4 w-4" />
                  <span>Terminal TUI</span>
                </button>
              </div>
            </div>

            {/* Power-ups & Mouse */}
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() =>
                  onChangeConfig({ powerUpsEnabled: !config.powerUpsEnabled })
                }
                className={`rounded-lg border px-3 py-2.5 text-left text-xs transition-colors ${
                  config.powerUpsEnabled
                    ? 'border-emerald-500/60 bg-emerald-500/10 text-emerald-200'
                    : 'border-slate-700 bg-slate-900/60 text-slate-400'
                }`}
              >
                <div className="font-semibold">Poderes na Quadra</div>
                <div className="mt-0.5 text-[11px] opacity-80">
                  {config.powerUpsEnabled ? 'Ativados' : 'Desativados'}
                </div>
              </button>

              <button
                type="button"
                onClick={() =>
                  onChangeConfig({ mouseControlP1: !config.mouseControlP1 })
                }
                className={`rounded-lg border px-3 py-2.5 text-left text-xs transition-colors ${
                  config.mouseControlP1
                    ? 'border-cyan-500/60 bg-cyan-500/10 text-cyan-200'
                    : 'border-slate-700 bg-slate-900/60 text-slate-400'
                }`}
              >
                <div className="font-semibold">Mouse (Jogador 1)</div>
                <div className="mt-0.5 text-[11px] opacity-80">
                  {config.mouseControlP1 ? 'Ativado' : 'Desativado'}
                </div>
              </button>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
