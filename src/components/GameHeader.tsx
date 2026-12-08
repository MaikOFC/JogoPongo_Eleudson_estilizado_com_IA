import { ActiveTab, GameState } from '../types/game';

interface GameHeaderProps {
  activeTab: ActiveTab;
  gameState: GameState;
  onSelectTab: (tab: ActiveTab) => void;
  onQuickStart: () => void;
}

const NAV_ITEMS: Array<{ id: ActiveTab; label: string }> = [
  { id: 'ARENA', label: 'Arena' },
  { id: 'REGRAS', label: 'Regras' },
  { id: 'HISTORICO', label: 'Histórico' },
  { id: 'CODIGO', label: 'Código C' },
];

export function GameHeader({
  activeTab,
  gameState,
  onSelectTab,
  onQuickStart,
}: GameHeaderProps) {
  const ctaLabel =
    activeTab !== 'ARENA'
      ? 'Ir para Arena'
      : gameState === 'TITLE_MENU'
        ? 'Iniciar Partida'
        : 'Nova Partida';

  return (
    <header className="border-b border-slate-800/80 bg-[#0B1120]/95 backdrop-blur-sm">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-8 px-4 py-3.5 sm:px-6">
        <button
          type="button"
          onClick={() => onSelectTab('ARENA')}
          className="font-display text-2xl font-bold tracking-tight text-slate-100 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-cyan-400"
        >
          Pongo Arena
        </button>

        <nav
          aria-label="Navegação principal"
          className="flex items-center gap-4 text-sm font-medium sm:gap-7"
        >
          {NAV_ITEMS.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`relative py-1.5 whitespace-nowrap shrink-0 transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-cyan-400 ${
                  isActive
                    ? 'text-slate-100'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {item.label}
                {isActive && (
                  <span className="absolute right-0 bottom-0 left-0 h-0.5 bg-cyan-400" />
                )}
              </button>
            );
          })}
        </nav>

        <div className="shrink-0">
          <button
            type="button"
            onClick={onQuickStart}
            className="rounded-lg bg-cyan-500 px-4 py-2 text-sm font-semibold text-slate-950 transition-colors duration-150 hover:bg-cyan-400 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300"
          >
            {ctaLabel}
          </button>
        </div>
      </div>
    </header>
  );
}
