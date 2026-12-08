import { useEffect, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Gamepad2,
  Globe,
  Loader2,
  Monitor,
  Play,
  Terminal,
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
  GameMode,
  GamepadMode,
  OnlineRole,
  OnlineStatus,
  VisualTheme,
} from '../types/game';
import { getConnectedGamepads, resolveEffectiveGamepadMode } from '../utils/gamepad';

interface TitleMenuProps {
  config: GameConfig;
  onlineStatus: OnlineStatus;
  onlineMessage: string;
  onlineRoomCode: string;
  onlineRole: OnlineRole;
  onChangeConfig: (patch: Partial<GameConfig>) => void;
  onStartGame: () => void;
  onCreateOnlineRoom: () => void;
  onJoinOnlineRoom: (code: string) => void;
  onCancelOnline: () => void;
}

const MODE_OPTIONS: Array<{ id: GameMode; label: string; detail: string }> = [
  { id: 'CPU', label: '1 Jogador vs CPU', detail: 'Duelo tático com 3 níveis' },
  { id: 'LOCAL_2P', label: '2 Jogadores Locais', detail: 'Teclado ou controle físico' },
  { id: 'ONLINE_P2P', label: 'Online (Sala P2P)', detail: 'Jogue à distância por código' },
  { id: 'SURVIVAL', label: 'Sobrevivência', detail: '3 vidas · rali infinito' },
];

const DIFFICULTY_OPTIONS: Array<{ id: Difficulty; label: string }> = [
  { id: 'CASUAL', label: 'Casual' },
  { id: 'TACTICAL', label: 'Tático' },
  { id: 'UNBEATABLE', label: 'Imbatível' },
];

const GAMEPAD_MODE_OPTIONS: Array<{ id: GamepadMode; label: string }> = [
  { id: 'AUTO', label: 'Automático' },
  { id: 'SPLIT_1P_2P', label: '1 Controle (2P)' },
  { id: 'DUAL_CONTROLLERS', label: '2 Controles' },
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
  onCreateOnlineRoom,
  onJoinOnlineRoom,
  onCancelOnline,
}: TitleMenuProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const configRef = useRef(config);
  configRef.current = config;

  const [joinCodeInput, setJoinCodeInput] = useState('');
  const [onlineTab, setOnlineTab] = useState<'CREATE' | 'JOIN'>('CREATE');
  const [copied, setCopied] = useState(false);
  const [gamepadCount, setGamepadCount] = useState(0);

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

  // Attract-mode preview canvas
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

  const setTheme = (theme: VisualTheme) => onChangeConfig({ theme });

  const effectivePadMode = resolveEffectiveGamepadMode(
    gamepadCount,
    config.gamepadMode,
    config.mode
  );

  const padSummary =
    gamepadCount === 0
      ? 'Nenhum controle detectado (aperte um botão no controle)'
      : effectivePadMode === 'SPLIT_1P_2P'
        ? `${gamepadCount} controle · Modo Dividido (Esq: J1 / Dir: J2)`
        : effectivePadMode === 'DUAL_CONTROLLERS'
          ? `${gamepadCount} controles · Controle 1 (J1) e Controle 2 (J2)`
          : `${gamepadCount} controle ativo para Jogador 1`;

  const handleCopyCode = async () => {
    if (!onlineRoomCode) return;
    try {
      await navigator.clipboard.writeText(onlineRoomCode);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard blocked in some browsers
    }
  };

  return (
    <section className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:py-10">
      <div className="grid grid-cols-1 items-stretch gap-8 lg:grid-cols-12">
        {/* Left Setup Column */}
        <div className="flex flex-col justify-between rounded-xl border border-slate-800 bg-[#111A2E] p-6 sm:p-7 lg:col-span-5">
          <div className="space-y-5">
            <div>
              <p className="text-xs font-medium text-slate-400">
                MaikOFC / Jogo-Pongo_ELEUDSON · Reconstrução Interativa
              </p>
              <h1 className="font-display mt-2 text-4xl font-bold tracking-tight text-slate-100 text-balance sm:text-5xl">
                Pongo Arena Online & Local
              </h1>
              <p className="mt-2.5 text-sm leading-relaxed text-slate-300">
                Jogue com teclado, mouse ou controles Xbox/genéricos (1 dividido ou 2 controles),
                desafie amigos online via código de sala e colete o Pet Guardião e Bola Dupla.
              </p>
            </div>

            {/* Game Mode */}
            <div>
              <label className="block text-xs font-semibold text-slate-300">
                Modo de jogo
              </label>
              <div className="mt-2 grid grid-cols-1 gap-2">
                {MODE_OPTIONS.map((m) => {
                  const active = config.mode === m.id;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => {
                        if (config.mode === 'ONLINE_P2P' && m.id !== 'ONLINE_P2P') {
                          onCancelOnline();
                        }
                        onChangeConfig({ mode: m.id });
                      }}
                      className={`flex items-center justify-between rounded-lg border px-3.5 py-2.5 text-left transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-cyan-400 ${
                        active
                          ? 'border-cyan-400 bg-cyan-500/10 text-slate-100'
                          : 'border-slate-700/70 bg-slate-900/50 text-slate-300 hover:border-slate-600 hover:text-slate-100'
                      }`}
                    >
                      <span className="text-sm font-semibold whitespace-nowrap">
                        {m.label}
                      </span>
                      <span className="text-xs text-slate-400">{m.detail}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Online P2P Lobby Panel */}
            {config.mode === 'ONLINE_P2P' && (
              <div className="rounded-lg border border-cyan-500/40 bg-slate-900/75 p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-xs font-semibold text-cyan-300">
                    <Globe className="h-4 w-4" />
                    <span>Sala Online P2P (WebRTC)</span>
                  </div>
                  <div className="flex rounded-md border border-slate-700 bg-slate-950 p-0.5 text-xs">
                    <button
                      type="button"
                      onClick={() => {
                        setOnlineTab('CREATE');
                        if (onlineStatus !== 'IDLE') onCancelOnline();
                      }}
                      className={`rounded px-2.5 py-1 font-medium transition-colors ${
                        onlineTab === 'CREATE'
                          ? 'bg-slate-700 text-slate-100'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      Criar Sala
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setOnlineTab('JOIN');
                        if (onlineStatus !== 'IDLE') onCancelOnline();
                      }}
                      className={`rounded px-2.5 py-1 font-medium transition-colors ${
                        onlineTab === 'JOIN'
                          ? 'bg-slate-700 text-slate-100'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      Entrar
                    </button>
                  </div>
                </div>

                {onlineTab === 'CREATE' ? (
                  <div className="space-y-3">
                    {onlineStatus === 'IDLE' || onlineStatus === 'ERROR' ? (
                      <button
                        type="button"
                        onClick={onCreateOnlineRoom}
                        className="w-full rounded-lg bg-cyan-500 px-4 py-2 text-sm font-bold text-slate-950 transition-colors hover:bg-cyan-400"
                      >
                        Gerar Código da Sala
                      </button>
                    ) : (
                      <div className="space-y-2.5">
                        <div className="flex items-center justify-between rounded-lg border border-slate-700 bg-slate-950 px-3 py-2">
                          <div>
                            <div className="text-[11px] text-slate-400">Código da Sala</div>
                            <div className="font-mono-tabular text-lg font-bold tracking-wider text-cyan-300">
                              {onlineRoomCode}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={handleCopyCode}
                            className="flex items-center gap-1.5 rounded-md border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-slate-500"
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

                        <div className="flex items-center justify-between text-xs">
                          <span className="flex items-center gap-1.5 text-slate-300">
                            {(onlineStatus === 'CONNECTING' ||
                              onlineStatus === 'WAITING_OPPONENT') && (
                              <Loader2 className="h-3.5 w-3.5 animate-spin text-cyan-400" />
                            )}
                            <span>{onlineMessage}</span>
                          </span>
                          <button
                            type="button"
                            onClick={onCancelOnline}
                            className="text-slate-400 hover:text-red-300"
                          >
                            Cancelar
                          </button>
                        </div>
                      </div>
                    )}
                    {onlineStatus === 'ERROR' && (
                      <p className="flex items-center gap-1.5 text-xs text-red-400">
                        <XCircle className="h-3.5 w-3.5 shrink-0" />
                        <span>{onlineMessage}</span>
                      </p>
                    )}
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={joinCodeInput}
                        onChange={(e) => setJoinCodeInput(e.target.value.toUpperCase())}
                        placeholder="Ex: PONGO-4829"
                        maxLength={12}
                        className="font-mono-tabular flex-1 rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
                      />
                      <button
                        type="button"
                        disabled={onlineStatus === 'CONNECTING'}
                        onClick={() => onJoinOnlineRoom(joinCodeInput)}
                        className="rounded-lg bg-cyan-500 px-4 py-2 text-sm font-bold text-slate-950 transition-colors hover:bg-cyan-400 disabled:opacity-50 whitespace-nowrap"
                      >
                        {onlineStatus === 'CONNECTING' ? 'Entrando...' : 'Entrar'}
                      </button>
                    </div>
                    {onlineMessage && onlineRole === 'GUEST' && (
                      <p
                        className={`text-xs ${
                          onlineStatus === 'ERROR' ? 'text-red-400' : 'text-slate-300'
                        }`}
                      >
                        {onlineMessage}
                      </p>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Conditional CPU Difficulty & Score Target */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {config.mode === 'CPU' && (
                <div>
                  <span className="block text-xs font-semibold text-slate-300">
                    Dificuldade da CPU
                  </span>
                  <div className="mt-2 flex rounded-lg border border-slate-800 bg-slate-900/90 p-1">
                    {DIFFICULTY_OPTIONS.map((d) => {
                      const active = config.difficulty === d.id;
                      return (
                        <button
                          key={d.id}
                          type="button"
                          onClick={() => onChangeConfig({ difficulty: d.id })}
                          className={`flex-1 rounded-md px-2 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                            active
                              ? 'bg-slate-700 text-slate-100'
                              : 'text-slate-400 hover:text-slate-200'
                          }`}
                        >
                          {d.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {config.mode !== 'SURVIVAL' && (
                <div className={config.mode !== 'CPU' ? 'sm:col-span-2' : ''}>
                  <span className="block text-xs font-semibold text-slate-300">
                    Pontos para vencer
                  </span>
                  <div className="mt-2 flex rounded-lg border border-slate-800 bg-slate-900/90 p-1">
                    {POINTS_OPTIONS.map((pts) => {
                      const active = config.pointsToWin === pts;
                      return (
                        <button
                          key={pts}
                          type="button"
                          onClick={() => onChangeConfig({ pointsToWin: pts })}
                          className={`flex-1 rounded-md px-2 py-1.5 text-xs font-medium tabular-nums transition-colors whitespace-nowrap ${
                            active
                              ? 'bg-slate-700 text-slate-100'
                              : 'text-slate-400 hover:text-slate-200'
                          }`}
                        >
                          {pts} pts
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* Gamepad Mode Selector */}
            <div className="rounded-lg border border-slate-800 bg-slate-900/60 p-3">
              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 text-xs font-semibold text-slate-200">
                  <Gamepad2 className="h-4 w-4 text-cyan-400" />
                  <span>Controles Xbox / Genérico</span>
                </span>
                <span className="font-mono-tabular text-[11px] text-slate-400">
                  {gamepadCount} conectado(s)
                </span>
              </div>

              {config.mode === 'LOCAL_2P' && (
                <div className="mt-2 flex rounded-lg border border-slate-800 bg-slate-950 p-1">
                  {GAMEPAD_MODE_OPTIONS.map((opt) => {
                    const active = config.gamepadMode === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => onChangeConfig({ gamepadMode: opt.id })}
                        className={`flex-1 rounded-md px-2 py-1 text-[11px] font-medium transition-colors whitespace-nowrap ${
                          active
                            ? 'bg-slate-700 text-slate-100'
                            : 'text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              )}

              <p className="mt-1.5 text-[11px] text-slate-400">{padSummary}</p>
            </div>

            {/* Modifiers & Input Toggles */}
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() =>
                  onChangeConfig({ powerUpsEnabled: !config.powerUpsEnabled })
                }
                className={`rounded-lg border px-3 py-2 text-left text-xs transition-colors ${
                  config.powerUpsEnabled
                    ? 'border-emerald-500/60 bg-emerald-500/10 text-emerald-200'
                    : 'border-slate-700 bg-slate-900/50 text-slate-400'
                }`}
              >
                <div className="font-semibold">Poderes na Quadra</div>
                <div className="mt-0.5 text-[11px] opacity-80">
                  {config.powerUpsEnabled ? 'Pet, ×2 e Turbo ativos' : 'Modo Clássico'}
                </div>
              </button>

              <button
                type="button"
                onClick={() =>
                  onChangeConfig({ mouseControlP1: !config.mouseControlP1 })
                }
                className={`rounded-lg border px-3 py-2 text-left text-xs transition-colors ${
                  config.mouseControlP1
                    ? 'border-cyan-500/60 bg-cyan-500/10 text-cyan-200'
                    : 'border-slate-700 bg-slate-900/50 text-slate-400'
                }`}
              >
                <div className="font-semibold">Mouse / Toque</div>
                <div className="mt-0.5 text-[11px] opacity-80">
                  {config.mouseControlP1 ? 'Ativado + Teclado' : 'Apenas Teclado / Pad'}
                </div>
              </button>
            </div>
          </div>

          {config.mode !== 'ONLINE_P2P' && (
            <div className="mt-6 border-t border-slate-800/80 pt-4">
              <button
                type="button"
                onClick={onStartGame}
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-cyan-500 px-5 py-3 text-base font-bold text-slate-950 transition-colors duration-150 hover:bg-cyan-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300"
              >
                <Play className="h-4 w-4 fill-current" />
                <span>Iniciar Partida</span>
              </button>
            </div>
          )}
        </div>

        {/* Right Live Attract-Mode Preview Column */}
        <div className="flex flex-col justify-between rounded-xl border border-slate-800 bg-[#111A2E] p-5 sm:p-6 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4">
            <div>
              <h2 className="font-display text-xl font-bold text-slate-100">
                Prévia ao vivo da quadra
              </h2>
              <p className="text-xs text-slate-400">
                Alterne entre o motor Arcade HD e a grade fiel 80×24 do terminal C99
              </p>
            </div>

            <div className="flex items-center rounded-lg border border-slate-800 bg-slate-900/90 p-1">
              <button
                type="button"
                onClick={() => setTheme('ARCADE')}
                className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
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
                onClick={() => setTheme('TUI_CLASSIC')}
                className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  config.theme === 'TUI_CLASSIC'
                    ? 'bg-slate-700 text-slate-100'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Terminal className="h-3.5 w-3.5" />
                <span>Terminal TUI</span>
              </button>
            </div>
          </div>

          <div className="relative overflow-hidden rounded-lg border border-slate-800 bg-[#070B12]">
            <canvas
              ref={canvasRef}
              width={COURT_WIDTH}
              height={COURT_HEIGHT}
              className="block aspect-video w-full"
            />
          </div>

          <div className="mt-4 space-y-2 border-t border-slate-800/80 pt-4 text-xs text-slate-400">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span>
                <strong className="text-red-400">J1:</strong> W / S + Espaço · Analógico Esq / LB
              </span>
              <span>
                <strong className="text-blue-400">J2:</strong> ↑ / ↓ ou I / K + Enter · Analógico Dir / RB
              </span>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
              <span>Poderes: ×2 Bola Dupla · ⚡ Vel. Extrema · P Pet Guardião (segura 1,5s e cospe)</span>
              <span className="font-mono-tabular">Pausa: Esc / P</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
