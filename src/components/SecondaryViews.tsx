import { Trash2 } from 'lucide-react';
import { SavedMatchRecord } from '../types/game';

interface RulesViewProps {
  onPlayNow: () => void;
}

export function RulesView({ onPlayNow }: RulesViewProps) {
  return (
    <section className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-800 pb-6">
        <div>
          <h1 className="font-display text-3xl font-bold text-slate-100 sm:text-4xl">
            Regras, Controles e Poderes
          </h1>
          <p className="mt-2 text-sm text-slate-400">
            Suporte a controles físicos (Xbox/genéricos), salas online P2P e novos modificadores táticos.
          </p>
        </div>
        <button
          type="button"
          onClick={onPlayNow}
          className="rounded-lg bg-cyan-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-cyan-400 whitespace-nowrap"
        >
          Ir para a Quadra
        </button>
      </div>

      <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-2">
        <div className="rounded-xl border border-slate-800 bg-[#111A2E] p-6">
          <h2 className="font-display text-xl font-bold text-slate-100">
            Controles (Teclado e Gamepad)
          </h2>
          <div className="mt-4 space-y-3 text-sm text-slate-300">
            <div className="flex items-center justify-between gap-3 border-b border-slate-800/80 pb-2.5">
              <span className="font-semibold text-red-400">Jogador 1 (Teclado)</span>
              <span className="font-mono-tabular text-xs text-slate-300">
                W / S · Espaço (Smash)
              </span>
            </div>
            <div className="flex items-center justify-between gap-3 border-b border-slate-800/80 pb-2.5">
              <span className="font-semibold text-blue-400">Jogador 2 (Teclado)</span>
              <span className="font-mono-tabular text-xs text-slate-300">
                ↑ / ↓ ou I / K · Enter (Smash)
              </span>
            </div>
            <div className="flex items-center justify-between gap-3 border-b border-slate-800/80 pb-2.5">
              <span className="font-semibold text-cyan-300">1 Controle Dividido (2P)</span>
              <span className="font-mono-tabular text-xs text-slate-300">
                Esq (Stick/D-Pad + LB/LT) · Dir (Stick/Y·A + RB/RT)
              </span>
            </div>
            <div className="flex items-center justify-between gap-3">
              <span className="font-semibold text-emerald-300">2 Controles Locais</span>
              <span className="font-mono-tabular text-xs text-slate-300">
                Controle 1 → J1 · Controle 2 → J2 (A/X/LB/RB)
              </span>
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-slate-800 bg-[#111A2E] p-6">
          <h2 className="font-display text-xl font-bold text-slate-100">
            Poderes na Quadra
          </h2>
          <div className="mt-4 space-y-3 text-sm">
            <div className="flex items-start justify-between gap-4 border-b border-slate-800/80 pb-2.5">
              <span className="font-semibold text-pink-400">P Pet Guardião</span>
              <span className="text-right text-xs text-slate-400">
                Engole a bola por 1,5s seguindo sua raquete para mirar e cospe em alta velocidade.
              </span>
            </div>
            <div className="flex items-start justify-between gap-4 border-b border-slate-800/80 pb-2.5">
              <span className="font-semibold text-amber-400">×2 Bola Dupla</span>
              <span className="text-right text-xs text-slate-400">
                Duplica a(s) bola(s) em jogo para múltiplas bolas simultâneas na arena.
              </span>
            </div>
            <div className="flex items-start justify-between gap-4 border-b border-slate-800/80 pb-2.5">
              <span className="font-semibold text-orange-400">⚡ Velocidade Extrema</span>
              <span className="text-right text-xs text-slate-400">
                Acelera a bola ao patamar turbo máximo com rastro flamejante.
              </span>
            </div>
            <div className="flex items-start justify-between gap-4 border-b border-slate-800/80 pb-2.5">
              <span className="font-semibold text-emerald-400">+ Raquete Expandida</span>
              <span className="text-right text-xs text-slate-400">
                Aumenta a altura da raquete por 8,5 segundos.
              </span>
            </div>
            <div className="flex items-start justify-between gap-4">
              <span className="font-semibold text-cyan-400">◈ Escudo de Fundo</span>
              <span className="text-right text-xs text-slate-400">
                Rebate automaticamente uma bola que passaria atrás da sua raquete.
              </span>
            </div>
          </div>
        </div>
      </div>

      <div className="mt-6 rounded-xl border border-slate-800 bg-[#111A2E] p-6">
        <h2 className="font-display text-xl font-bold text-slate-100">
          Multiplayer Online P2P (Compatível com Vercel)
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-slate-300">
          No modo <strong>Online (Sala P2P)</strong>, o criador gera um código único (ex.:{' '}
          <span className="font-mono-tabular text-cyan-300">PONGO-4829</span>) e atua como anfitrião
          via WebRTC direto no navegador. O convidado digita o código para conectar sem depender de
          servidor WebSocket dedicado, ideal para deploy estático na Vercel.
        </p>
      </div>
    </section>
  );
}

interface HistoryViewProps {
  records: SavedMatchRecord[];
  onClearHistory: () => void;
}

export function HistoryView({ records, onClearHistory }: HistoryViewProps) {
  const bestRallyOverall = records.reduce((max, r) => Math.max(max, r.bestRally), 0);
  const topSpeedOverall = records.reduce((max, r) => Math.max(max, r.maxSpeedKmh), 0);
  const p1Wins = records.filter((r) => r.mode !== 'SURVIVAL' && r.score1 > r.score2).length;

  const modeLabel = (mode: SavedMatchRecord['mode']) =>
    mode === 'CPU'
      ? 'vs CPU'
      : mode === 'LOCAL_2P'
        ? '2 Jogadores'
        : mode === 'ONLINE_P2P'
          ? 'Online P2P'
          : 'Sobrevivência';

  return (
    <section className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-800 pb-6">
        <div>
          <h1 className="font-display text-3xl font-bold text-slate-100 sm:text-4xl">
            Histórico e Recordes Locais
          </h1>
          <p className="mt-2 text-sm text-slate-400">
            Estatísticas salvas automaticamente neste navegador ao término de cada partida.
          </p>
        </div>

        {records.length > 0 && (
          <button
            type="button"
            onClick={onClearHistory}
            className="flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3.5 py-2 text-xs font-medium text-slate-300 transition-colors hover:border-red-500/60 hover:text-red-300 whitespace-nowrap"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>Limpar Histórico</span>
          </button>
        )}
      </div>

      <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-800 bg-[#111A2E] p-5">
          <div className="text-xs text-slate-400">Partidas Registradas</div>
          <div className="font-display mt-1 text-3xl font-bold tabular-nums text-slate-100">
            {records.length}
          </div>
          <div className="mt-1 text-xs text-slate-400 tabular-nums">
            Vitórias J1: {p1Wins}
          </div>
        </div>
        <div className="rounded-xl border border-slate-800 bg-[#111A2E] p-5">
          <div className="text-xs text-slate-400">Maior Rali Alcançado</div>
          <div className="font-display mt-1 text-3xl font-bold tabular-nums text-cyan-400">
            {bestRallyOverall} rebatidas
          </div>
        </div>
        <div className="rounded-xl border border-slate-800 bg-[#111A2E] p-5">
          <div className="text-xs text-slate-400">Velocidade Máxima</div>
          <div className="font-display mt-1 text-3xl font-bold tabular-nums text-amber-400">
            {topSpeedOverall} km/h
          </div>
        </div>
      </div>

      {records.length === 0 ? (
        <div className="mt-8 rounded-xl border border-slate-800 bg-[#111A2E] p-10 text-center">
          <p className="text-sm font-medium text-slate-300">
            Nenhuma partida concluída ainda.
          </p>
          <p className="mt-1 text-xs text-slate-400">
            Jogue uma partida completa na Arena para registrar seu placar e recordes de velocidade.
          </p>
        </div>
      ) : (
        <div className="mt-6 overflow-x-auto rounded-xl border border-slate-800 bg-[#111A2E]">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-800 text-xs text-slate-400">
              <tr>
                <th className="px-4 py-3 font-medium">Modo</th>
                <th className="px-4 py-3 font-medium">Resultado</th>
                <th className="px-4 py-3 font-medium text-right">Placar</th>
                <th className="px-4 py-3 font-medium text-right">Rali Máx.</th>
                <th className="px-4 py-3 font-medium text-right">Velocidade</th>
                <th className="px-4 py-3 font-medium text-right">Data</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {records.map((rec) => (
                <tr key={rec.id} className="hover:bg-slate-800/30">
                  <td className="px-4 py-3 text-slate-200">{modeLabel(rec.mode)}</td>
                  <td className="px-4 py-3 font-medium text-emerald-400">
                    {rec.winnerLabel}
                  </td>
                  <td className="font-mono-tabular px-4 py-3 text-right text-slate-200">
                    {rec.mode === 'SURVIVAL'
                      ? `${rec.survivalPoints} pts`
                      : `${rec.score1} × ${rec.score2}`}
                  </td>
                  <td className="font-mono-tabular px-4 py-3 text-right text-slate-300">
                    {rec.bestRally}
                  </td>
                  <td className="font-mono-tabular px-4 py-3 text-right text-amber-400">
                    {rec.maxSpeedKmh} km/h
                  </td>
                  <td className="font-mono-tabular px-4 py-3 text-right text-xs text-slate-400">
                    {new Date(rec.timestamp).toLocaleDateString('pt-BR')}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

interface SourceCodeViewProps {
  onSwitchToTui: () => void;
}

export function SourceCodeView({ onSwitchToTui }: SourceCodeViewProps) {
  const comparisons = [
    {
      original: 'Terminal ncursesw (24×80, usleep 50ms)',
      rebuilt: 'HTML5 Canvas 960×540 a 60fps + Modo TUI 80×24 fiel',
    },
    {
      original: 'Movimento discreto vx/vy = ±1 caractere',
      rebuilt: 'Física contínua sub-stepped, ângulo por impacto, spin e Pet Guardião',
    },
    {
      original: '2 jogadores apenas no mesmo teclado',
      rebuilt: 'Online P2P (WebRTC na Vercel) + 1 Controle Dividido ou 2 Controles Xbox',
    },
    {
      original: 'Paleta bibtela.h (Ciano, Amarelo, Vermelho, Azul, Verde, Magenta)',
      rebuilt: 'Preservada integralmente tanto no tema Arcade quanto no TUI',
    },
    {
      original: 'ler_tecla() bloqueado a 1 tecla por frame',
      rebuilt: 'Multi-tecla simultâneo, Gamepad API, mouse/toque e golpe Smash',
    },
  ];

  return (
    <section className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-800 pb-6">
        <div>
          <h1 className="font-display text-3xl font-bold text-slate-100 sm:text-4xl">
            Do Repositório C99 para a Arena Web
          </h1>
          <p className="mt-2 text-sm text-slate-400">
            Mapeamento direto dos arquivos originais <span className="font-mono-tabular text-slate-300">main.c</span>,{' '}
            <span className="font-mono-tabular text-slate-300">bibtela.h</span> e{' '}
            <span className="font-mono-tabular text-slate-300">bibtela.c</span> de MaikOFC/Jogo-Pongo_ELEUDSON.
          </p>
        </div>

        <button
          type="button"
          onClick={onSwitchToTui}
          className="rounded-lg bg-cyan-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-cyan-400 whitespace-nowrap"
        >
          Testar Modo TUI 80×24
        </button>
      </div>

      <div className="mt-6 overflow-hidden rounded-xl border border-slate-800 bg-[#111A2E]">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-slate-800 text-xs text-slate-400">
            <tr>
              <th className="px-5 py-3.5 font-medium">Original (Jogo-Pongo_ELEUDSON)</th>
              <th className="px-5 py-3.5 font-medium">Reconstrução Interativa (Pongo Arena)</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/70">
            {comparisons.map((row) => (
              <tr key={row.original}>
                <td className="px-5 py-3.5 text-slate-300">{row.original}</td>
                <td className="px-5 py-3.5 font-medium text-cyan-300">{row.rebuilt}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="mt-6 rounded-xl border border-slate-800 bg-[#070B12] p-5">
        <div className="text-xs font-semibold text-slate-400">
          Constantes originais preservadas de bibtela.h e main.c
        </div>
        <pre className="font-mono-tabular mt-3 overflow-x-auto text-xs leading-relaxed text-emerald-400">
{`#define X_MAX 24
#define Y_MAX 80
#define ALTURA_RAQUETE 4
#define PONTOS_PARA_VENCER 5

// Pares de cores originais (bibtela.h)
COR_MOLDURA   -> Ciano    (#22D3EE)
COR_BOLA      -> Amarelo  (#FACC15)
COR_RAQUETE_1 -> Vermelho (#EF4444)
COR_RAQUETE_2 -> Azul     (#3B82F6)
COR_PLACAR    -> Verde    (#22C55E)
COR_REDE      -> Magenta  (#E879F9)`}
        </pre>
      </div>
    </section>
  );
}
