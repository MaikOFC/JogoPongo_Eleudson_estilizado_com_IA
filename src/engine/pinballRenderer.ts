import { GameConfig, PinballModeState } from '../types/game';
import { COURT_HEIGHT, COURT_PADDING, COURT_WIDTH } from './pongEngine';

function easeOutCubic(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return 1 - Math.pow(1 - c, 3);
}

// Deterministic subtle space starfield (kept discreet so it never distracts)
const SPACE_STARS: Array<{
  x: number;
  y: number;
  r: number;
  alpha: number;
  phase: number;
  sparkle: boolean;
}> = Array.from({ length: 54 }, (_, i) => {
  const s1 = Math.sin(i * 127.1 + 31.7) * 43758.5453;
  const s2 = Math.sin(i * 269.5 + 183.3) * 24634.6345;
  const s3 = Math.sin(i * 419.2 + 71.1) * 19283.4123;
  const rx = s1 - Math.floor(s1);
  const ry = s2 - Math.floor(s2);
  const rz = s3 - Math.floor(s3);
  return {
    x: COURT_PADDING + 18 + rx * (COURT_WIDTH - COURT_PADDING * 2 - 36),
    y: COURT_PADDING + 14 + ry * (COURT_HEIGHT - COURT_PADDING * 2 - 28),
    r: rz > 0.86 ? 1.8 : rz > 0.45 ? 1.25 : 0.9,
    alpha: 0.1 + rz * 0.2,
    phase: i * 0.73,
    sparkle: i % 13 === 0,
  };
});

export function renderPinballArenaLayer(
  ctx: CanvasRenderingContext2D,
  pinball: PinballModeState,
  reduceMotion: boolean
): void {
  const t = reduceMotion ? 1 : easeOutCubic(pinball.transitionProgress);
  const nowSec = performance.now() * 0.001;

  ctx.save();
  ctx.globalAlpha = t;

  // 1. Subtle starry space backdrop (very discreet)
  for (const star of SPACE_STARS) {
    const twinkle = reduceMotion
      ? 1
      : 0.72 + 0.28 * Math.sin(nowSec * 1.4 + star.phase);
    ctx.fillStyle = `rgba(226, 232, 240, ${(star.alpha * twinkle).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(star.x, star.y, star.r, 0, Math.PI * 2);
    ctx.fill();

    if (star.sparkle) {
      ctx.strokeStyle = `rgba(186, 230, 253, ${(star.alpha * 0.75 * twinkle).toFixed(3)})`;
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(star.x - 3.5, star.y);
      ctx.lineTo(star.x + 3.5, star.y);
      ctx.moveTo(star.x, star.y - 3.5);
      ctx.lineTo(star.x, star.y + 3.5);
      ctx.stroke();
    }
  }

  // 2. Drain hole pockets ("buracos") in the middle of each side
  const drawDrainHole = (side: 1 | 2) => {
    const xStart = side === 1 ? COURT_PADDING : pinball.railX2;
    const width = side === 1 ? pinball.railX1 - COURT_PADDING : COURT_WIDTH - COURT_PADDING - pinball.railX2;
    const yStart = pinball.holeTopY + 4;
    const height = pinball.holeBottomY - pinball.holeTopY - 8;
    const accent = side === 1 ? 'rgba(239, 68, 68, 0.22)' : 'rgba(59, 130, 246, 0.22)';
    const edgeColor = side === 1 ? 'rgba(239, 68, 68, 0.5)' : 'rgba(59, 130, 246, 0.5)';

    const grad = ctx.createLinearGradient(
      side === 1 ? xStart : xStart + width,
      0,
      side === 1 ? xStart + width : xStart,
      0
    );
    grad.addColorStop(0, 'rgba(2, 6, 23, 0.92)');
    grad.addColorStop(1, accent);

    ctx.fillStyle = grad;
    ctx.fillRect(xStart, yStart, width, height);

    ctx.save();
    ctx.strokeStyle = edgeColor;
    ctx.lineWidth = 1.5;
    ctx.setLineDash([5, 5]);
    const thresholdX = side === 1 ? COURT_PADDING + 10 : COURT_WIDTH - COURT_PADDING - 10;
    ctx.beginPath();
    ctx.moveTo(thresholdX, yStart + 6);
    ctx.lineTo(thresholdX, yStart + height - 6);
    ctx.stroke();
    ctx.restore();
  };

  drawDrainHole(1);
  drawDrainHole(2);

  // 3. Solid side pinball rails above and below each hole
  const drawRail = (x: number, y1: number, y2: number, accent: string) => {
    ctx.save();
    ctx.shadowColor = accent;
    ctx.shadowBlur = 8;
    ctx.fillStyle = '#334155';
    ctx.strokeStyle = '#CBD5E1';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(x - 5, y1, 10, y2 - y1, 5);
    ctx.fill();
    ctx.stroke();

    // Inner metallic highlight
    ctx.shadowBlur = 0;
    ctx.fillStyle = 'rgba(248, 250, 252, 0.25)';
    ctx.fillRect(x - 1.5, y1 + 6, 3, Math.max(8, y2 - y1 - 12));
    ctx.restore();
  };

  drawRail(pinball.railX1, COURT_PADDING, pinball.holeTopY, '#EF4444');
  drawRail(pinball.railX1, pinball.holeBottomY, COURT_HEIGHT - COURT_PADDING, '#EF4444');
  drawRail(pinball.railX2, COURT_PADDING, pinball.holeTopY, '#3B82F6');
  drawRail(pinball.railX2, pinball.holeBottomY, COURT_HEIGHT - COURT_PADDING, '#3B82F6');

  // 4. Stylized Irregular Zero-Gravity Meteors with Craters
  for (const meteor of pinball.meteors) {
    const scale = (0.55 + 0.45 * t) * (1 + meteor.hitFlash * 0.08);
    const n = meteor.shape.length;

    ctx.save();
    ctx.translate(meteor.x, meteor.y);
    ctx.scale(scale, scale);

    // Subtle zero-G halo / impact flash
    ctx.shadowColor = meteor.hitFlash > 0.2 ? '#FACC15' : '#475569';
    ctx.shadowBlur = meteor.hitFlash > 0.2 ? 22 : 10;

    // Build rocky organic asteroid polygon rotated by meteor.angle
    ctx.beginPath();
    for (let i = 0; i < n; i++) {
      const a = meteor.angle + (i / n) * Math.PI * 2;
      const r = meteor.radius * meteor.shape[i];
      const vx = Math.cos(a) * r;
      const vy = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(vx, vy);
      else ctx.lineTo(vx, vy);
    }
    ctx.closePath();

    // Rocky mineral gradient (not a flat ball!)
    const rockGrad = ctx.createRadialGradient(
      -meteor.radius * 0.28,
      -meteor.radius * 0.28,
      meteor.radius * 0.12,
      0,
      0,
      meteor.radius * 1.15
    );
    if (meteor.hitFlash > 0.35) {
      rockGrad.addColorStop(0, '#E2E8F0');
      rockGrad.addColorStop(0.55, '#64748B');
      rockGrad.addColorStop(1, '#334155');
    } else {
      rockGrad.addColorStop(0, '#64748B');
      rockGrad.addColorStop(0.55, '#334155');
      rockGrad.addColorStop(1, '#1E293B');
    }
    ctx.fillStyle = rockGrad;
    ctx.fill();

    ctx.shadowBlur = 0;
    ctx.lineWidth = 2.2;
    ctx.strokeStyle = meteor.hitFlash > 0.2 ? '#FACC15' : '#94A3B8';
    ctx.stroke();

    // Rotate inner rock surface details (facets & craters) with the meteor
    ctx.rotate(meteor.angle);

    // Subtle mineral fracture ridge lines
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.45)';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(-meteor.radius * 0.52, -meteor.radius * 0.08);
    ctx.lineTo(-meteor.radius * 0.12, meteor.radius * 0.12);
    ctx.lineTo(meteor.radius * 0.42, -meteor.radius * 0.16);
    ctx.stroke();

    // Shaded craters (matching concept sketch!)
    for (const crater of meteor.craters) {
      const cx = crater.ox * meteor.radius;
      const cy = crater.oy * meteor.radius;
      const cr = crater.r * meteor.radius;

      ctx.beginPath();
      ctx.arc(cx, cy, cr, 0, Math.PI * 2);
      ctx.fillStyle = '#0F172A';
      ctx.fill();

      // Crater inner floor shadow & bright lip
      ctx.beginPath();
      ctx.arc(cx + cr * 0.14, cy + cr * 0.14, cr * 0.72, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(30, 41, 59, 0.85)';
      ctx.fill();

      ctx.beginPath();
      ctx.arc(cx, cy, cr, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.55)';
      ctx.lineWidth = 1.4;
      ctx.stroke();
    }

    ctx.restore();
  }

  // 5. Pinball Catapult Flippers ("pás / palhetas")
  for (const flipper of pinball.flippers) {
    const tipX = flipper.pivotX + Math.cos(flipper.angle) * flipper.length;
    const tipY = flipper.pivotY + Math.sin(flipper.angle) * flipper.length;
    const baseColor = flipper.side === 1 ? '#EF4444' : '#3B82F6';
    const lightColor = flipper.side === 1 ? '#FCA5A5' : '#93C5FD';

    ctx.save();
    ctx.shadowColor = flipper.flash > 0.2 ? '#FACC15' : baseColor;
    ctx.shadowBlur = flipper.active || flipper.flash > 0.2 ? 16 : 8;

    // Tapered flipper body (wide pivot hub -> sleek tip)
    const perpX = -Math.sin(flipper.angle);
    const perpY = Math.cos(flipper.angle);
    const rPivot = 8;
    const rTip = 5;

    ctx.beginPath();
    ctx.moveTo(flipper.pivotX + perpX * rPivot, flipper.pivotY + perpY * rPivot);
    ctx.lineTo(tipX + perpX * rTip, tipY + perpY * rTip);
    ctx.arc(tipX, tipY, rTip, flipper.angle + Math.PI / 2, flipper.angle - Math.PI / 2, true);
    ctx.lineTo(flipper.pivotX - perpX * rPivot, flipper.pivotY - perpY * rPivot);
    ctx.arc(
      flipper.pivotX,
      flipper.pivotY,
      rPivot,
      flipper.angle - Math.PI / 2,
      flipper.angle + Math.PI / 2,
      true
    );
    ctx.closePath();

    ctx.fillStyle = flipper.flash > 0.35 ? '#FACC15' : baseColor;
    ctx.fill();
    ctx.lineWidth = 1.8;
    ctx.strokeStyle = flipper.active ? '#F8FAFC' : lightColor;
    ctx.stroke();

    // Metallic pivot hub bolt
    ctx.shadowBlur = 0;
    ctx.beginPath();
    ctx.arc(flipper.pivotX, flipper.pivotY, 3.6, 0, Math.PI * 2);
    ctx.fillStyle = '#E2E8F0';
    ctx.fill();

    ctx.restore();
  }

  ctx.restore();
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

    const timerLabel = pinball.suddenDeath
      ? 'MORTE SUBITA!'
      : `${pinball.timeRemaining.toFixed(0)}s`;
    const banner = ` PINBALL ${pinball.score1} x ${pinball.score2} (${timerLabel}) `;
    const startCol = Math.max(0, Math.floor((COLS - banner.length) / 2));
    for (let i = 0; i < banner.length; i++) {
      putChar(2, startCol + i, banner[i], '#F8FAFC');
    }

    // Side rails & central hole markers in TUI
    const railCol1 = Math.round((pinball.railX1 / COURT_WIDTH) * (COLS - 1));
    const railCol2 = Math.round((pinball.railX2 / COURT_WIDTH) * (COLS - 1));
    const holeTopRow = Math.round((pinball.holeTopY / COURT_HEIGHT) * (ROWS - 1));
    const holeBotRow = Math.round((pinball.holeBottomY / COURT_HEIGHT) * (ROWS - 1));
    for (let r = 2; r <= 22; r++) {
      if (r <= holeTopRow || r >= holeBotRow) {
        putChar(r, railCol1, '║', '#EF4444');
        putChar(r, railCol2, '║', '#3B82F6');
      }
    }

    // Flippers in TUI
    for (const f of pinball.flippers) {
      const midX = f.pivotX + Math.cos(f.angle) * (f.length * 0.55);
      const midY = f.pivotY + Math.sin(f.angle) * (f.length * 0.55);
      const col = Math.round((midX / COURT_WIDTH) * (COLS - 1));
      const row = Math.round((midY / COURT_HEIGHT) * (ROWS - 1));
      const ch =
        f.side === 1
          ? f.slot === 'TOP'
            ? f.active
              ? '\\'
              : '/'
            : f.active
              ? '/'
              : '\\'
          : f.slot === 'TOP'
            ? f.active
              ? '/'
              : '\\'
            : f.active
              ? '\\'
              : '/';
      putChar(row, col, ch, f.side === 1 ? '#EF4444' : '#3B82F6');
    }

    // Meteors in TUI
    for (const m of pinball.meteors) {
      const col = Math.round((m.x / COURT_WIDTH) * (COLS - 1));
      const row = Math.round((m.y / COURT_HEIGHT) * (ROWS - 1));
      const color = m.hitFlash > 0.2 ? '#FACC15' : '#94A3B8';
      putChar(row, col - 1, '{', color);
      putChar(row, col, '*', color);
      putChar(row, col + 1, '}', color);
    }

    ctx.restore();
    return;
  }

  // Arcade HD Top Pinball Score & Timer Pill (goals in opponent's hole)
  ctx.globalAlpha = t;

  ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
  ctx.strokeStyle = pinball.suddenDeath ? 'rgba(250, 204, 21, 0.7)' : 'rgba(248, 250, 252, 0.4)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(COURT_WIDTH / 2 - 190, COURT_PADDING + 8, 380, 38, 10);
  ctx.fill();
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '700 15px "JetBrains Mono", monospace';
  ctx.fillStyle = '#EF4444';
  ctx.fillText(`J1 ${pinball.score1}`, COURT_WIDTH / 2 - 125, COURT_PADDING + 27);

  ctx.fillStyle = pinball.suddenDeath ? '#FACC15' : '#F8FAFC';
  ctx.font = '700 13px "JetBrains Mono", monospace';
  ctx.fillText(
    pinball.suddenDeath
      ? 'PINBALL · GOL DE OURO!'
      : `PINBALL · ${pinball.timeRemaining.toFixed(1)}s (até 3)`,
    COURT_WIDTH / 2,
    COURT_PADDING + 27
  );

  ctx.fillStyle = '#3B82F6';
  ctx.font = '700 15px "JetBrains Mono", monospace';
  ctx.fillText(
    `${pinball.score2} ${p2Label === 'CPU' ? 'CPU' : 'J2'}`,
    COURT_WIDTH / 2 + 125,
    COURT_PADDING + 27
  );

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
