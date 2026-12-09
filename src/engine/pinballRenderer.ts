import { GameConfig, PinballModeState } from '../types/game';
import { COURT_HEIGHT, COURT_PADDING, COURT_WIDTH } from './pongEngine';

function easeOutCubic(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return 1 - Math.pow(1 - c, 3);
}

export function renderPinballOverlay(
  ctx: CanvasRenderingContext2D,
  pinball: PinballModeState,
  config: GameConfig,
  reduceMotion: boolean
): void {
  const t = reduceMotion ? 1 : easeOutCubic(pinball.transitionProgress);
  const p2Label =
    config.mode === 'LOCAL_2P'
      ? 'JOGADOR 2'
      : config.mode === 'ONLINE_P2P'
        ? 'JOGADOR 2 (ON)'
        : 'CPU';

  ctx.save();

  if (config.theme === 'TUI_CLASSIC') {
    const COLS = 80;
    const ROWS = 24;
    const cellW = COURT_WIDTH / COLS;
    const cellH = COURT_HEIGHT / ROWS;

    ctx.font = `700 ${Math.floor(cellH * 0.78)}px "JetBrains Mono", monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    const putChar = (row: number, col: number, ch: string, color: string) => {
      if (row < 0 || row >= ROWS || col < 0 || col >= COLS) return;
      ctx.fillStyle = color;
      ctx.fillText(ch, col * cellW + cellW / 2, row * cellH + cellH / 2 + 1);
    };

    const banner = ` PINBALL ${pinball.score1} x ${pinball.score2} (${pinball.timeRemaining.toFixed(0)}s) `;
    const startCol = Math.max(0, Math.floor((COLS - banner.length) / 2));
    for (let i = 0; i < banner.length; i++) {
      putChar(2, startCol + i, banner[i], '#F8FAFC');
    }

    for (const b of pinball.bumpers) {
      const col = Math.round((b.x / COURT_WIDTH) * (COLS - 1));
      const row = Math.round((b.y / COURT_HEIGHT) * (ROWS - 1));
      const ch = b.hitFlash > 0.2 ? '*' : 'O';
      const color = b.hitFlash > 0.2 ? '#FACC15' : b.color;
      putChar(row, col - 1, '(', color);
      putChar(row, col, ch, color);
      putChar(row, col + 1, ')', color);
    }

    ctx.restore();
    return;
  }

  // Arcade HD Pinball table overlay (layered cleanly on the court!)
  ctx.globalAlpha = t;

  // Top Pinball Score & Timer Pill
  ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
  ctx.strokeStyle = 'rgba(248, 250, 252, 0.45)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(COURT_WIDTH / 2 - 175, COURT_PADDING + 8, 350, 38, 10);
  ctx.fill();
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '700 15px "JetBrains Mono", monospace';
  ctx.fillStyle = '#EF4444';
  ctx.fillText(`J1 ${pinball.score1}`, COURT_WIDTH / 2 - 108, COURT_PADDING + 27);

  ctx.fillStyle = '#F8FAFC';
  ctx.font = '700 13px "JetBrains Mono", monospace';
  ctx.fillText(`PINBALL · ${pinball.timeRemaining.toFixed(1)}s`, COURT_WIDTH / 2, COURT_PADDING + 27);

  ctx.fillStyle = '#3B82F6';
  ctx.font = '700 15px "JetBrains Mono", monospace';
  ctx.fillText(`${pinball.score2} ${p2Label === 'CPU' ? 'CPU' : 'J2'}`, COURT_WIDTH / 2 + 108, COURT_PADDING + 27);

  // Glowing Pinball Bumpers
  for (const bumper of pinball.bumpers) {
    const scale = (0.5 + 0.5 * t) * (1 + bumper.hitFlash * 0.18);
    const r = bumper.radius * scale;

    ctx.save();
    ctx.shadowColor = bumper.color;
    ctx.shadowBlur = bumper.hitFlash > 0 ? 24 : 12;

    // Outer halo ring
    ctx.beginPath();
    ctx.arc(bumper.x, bumper.y, r + 6, 0, Math.PI * 2);
    ctx.strokeStyle = bumper.hitFlash > 0.2 ? '#FACC15' : `${bumper.color}55`;
    ctx.lineWidth = 2.5;
    ctx.stroke();

    // Inner bumper dome
    ctx.beginPath();
    ctx.arc(bumper.x, bumper.y, r, 0, Math.PI * 2);
    ctx.fillStyle = bumper.hitFlash > 0.25 ? '#FFFFFF' : '#1E293B';
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = bumper.color;
    ctx.stroke();

    // Center cap + points
    ctx.shadowBlur = 0;
    ctx.fillStyle = bumper.hitFlash > 0.25 ? '#0F172A' : bumper.color;
    ctx.font = '700 11px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`+${bumper.points}`, bumper.x, bumper.y + 1);
    ctx.restore();
  }

  // Result Banner
  if (pinball.phase === 'RESULT' && pinball.winner) {
    ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
    ctx.strokeStyle = '#F8FAFC';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(COURT_WIDTH / 2 - 175, COURT_HEIGHT / 2 - 44, 350, 88, 12);
    ctx.fill();
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.fillStyle = '#FACC15';
    ctx.font = '700 26px "Barlow Condensed", sans-serif';
    ctx.fillText(
      pinball.winner === 1 ? 'JOGADOR 1 VENCEU O PINBALL!' : `${p2Label} VENCEU O PINBALL!`,
      COURT_WIDTH / 2,
      COURT_HEIGHT / 2 - 8
    );
    ctx.fillStyle = '#10B981';
    ctx.font = '700 13px "JetBrains Mono", monospace';
    ctx.fillText(
      config.mode === 'SURVIVAL'
        ? pinball.winner === 1
          ? '+400 PTS!'
          : '-1 VIDA!'
        : '+2 PONTOS NO PLACAR!',
      COURT_WIDTH / 2,
      COURT_HEIGHT / 2 + 22
    );
  }

  ctx.restore();
}
