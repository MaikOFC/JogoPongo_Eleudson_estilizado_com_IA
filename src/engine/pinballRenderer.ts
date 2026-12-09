import { GameConfig, PinballModeState } from '../types/game';
import { PINBALL_CENTER_X } from './pinballEngine';
import { COURT_HEIGHT, COURT_PADDING, COURT_WIDTH } from './pongEngine';

function easeOutCubic(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return 1 - Math.pow(1 - c, 3);
}

const CIRCUIT_VEINS: Array<Array<[number, number]>> = [
  [
    [480, 270],
    [418, 226],
    [352, 198],
    [295, 148],
  ],
  [
    [480, 270],
    [418, 314],
    [352, 342],
    [295, 392],
  ],
  [
    [480, 270],
    [542, 226],
    [608, 198],
    [665, 148],
  ],
  [
    [480, 270],
    [542, 314],
    [608, 342],
    [665, 392],
  ],
  [
    [260, 270],
    [214, 240],
    [164, 222],
  ],
  [
    [260, 270],
    [214, 300],
    [164, 318],
  ],
  [
    [700, 270],
    [746, 240],
    [796, 222],
  ],
  [
    [700, 270],
    [746, 300],
    [796, 318],
  ],
];

function drawGravityChevrons(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  dir: -1 | 1,
  color: string,
  alpha: number
): void {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.globalAlpha = alpha;
  ctx.lineWidth = 2.2;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (let k = -1; k <= 1; k++) {
    const cx = x + k * 14 * dir;
    ctx.beginPath();
    ctx.moveTo(cx - 5 * dir, y - 8);
    ctx.lineTo(cx + 4 * dir, y);
    ctx.lineTo(cx - 5 * dir, y + 8);
    ctx.stroke();
  }
  ctx.restore();
}

export function renderPinballArenaLayer(
  ctx: CanvasRenderingContext2D,
  pinball: PinballModeState,
  reduceMotion: boolean
): void {
  const t = reduceMotion ? 1 : easeOutCubic(pinball.transitionProgress);
  const nowSec = performance.now() * 0.001;

  ctx.save();
  ctx.globalAlpha = t;

  // 1. Horizontal Two-Slope Cyber-Pinball Backdrop (left pulls ← red, right pulls → blue)
  const leftZoneGrad = ctx.createLinearGradient(PINBALL_CENTER_X, 0, COURT_PADDING, 0);
  leftZoneGrad.addColorStop(0, 'rgba(30, 27, 75, 0.25)');
  leftZoneGrad.addColorStop(1, 'rgba(239, 68, 68, 0.09)');
  ctx.fillStyle = leftZoneGrad;
  ctx.fillRect(
    COURT_PADDING,
    COURT_PADDING,
    PINBALL_CENTER_X - COURT_PADDING,
    COURT_HEIGHT - COURT_PADDING * 2
  );

  const rightZoneGrad = ctx.createLinearGradient(PINBALL_CENTER_X, 0, COURT_WIDTH - COURT_PADDING, 0);
  rightZoneGrad.addColorStop(0, 'rgba(30, 27, 75, 0.25)');
  rightZoneGrad.addColorStop(1, 'rgba(59, 130, 246, 0.09)');
  ctx.fillStyle = rightZoneGrad;
  ctx.fillRect(
    PINBALL_CENTER_X,
    COURT_PADDING,
    COURT_WIDTH - COURT_PADDING - PINBALL_CENTER_X,
    COURT_HEIGHT - COURT_PADDING * 2
  );

  // Subtle glowing electric circuit veins on the playfield
  ctx.save();
  ctx.strokeStyle = 'rgba(34, 211, 238, 0.14)';
  ctx.lineWidth = 1.6;
  for (const vein of CIRCUIT_VEINS) {
    ctx.beginPath();
    vein.forEach(([vx, vy], idx) => {
      if (idx === 0) ctx.moveTo(vx, vy);
      else ctx.lineTo(vx, vy);
    });
    ctx.stroke();
  }
  ctx.restore();

  // Animated floor gravity flow chevrons showing downward pull toward each drain
  const wave = reduceMotion ? 0 : (nowSec * 1.4) % 1;
  const leftActive = pinball.ballSide === 1;
  const rightActive = pinball.ballSide === 2;
  for (const cy of [150, 270, 390]) {
    drawGravityChevrons(
      ctx,
      250 - wave * 20,
      cy,
      -1,
      '#FB7185',
      leftActive ? 0.28 : 0.11
    );
    drawGravityChevrons(
      ctx,
      710 + wave * 20,
      cy,
      1,
      '#60A5FA',
      rightActive ? 0.28 : 0.11
    );
  }

  // Center Gravity Ridge Divider + Side-Switch Effect
  const flipRatio = pinball.gravityFlipTimer > 0 ? pinball.gravityFlipTimer / 0.55 : 0;
  const flipColor = pinball.gravityFlipDir === 1 ? '#38BDF8' : '#FB7185';
  ctx.save();
  ctx.strokeStyle =
    flipRatio > 0 ? flipColor : 'rgba(168, 85, 247, 0.52)';
  ctx.shadowColor = flipRatio > 0 ? flipColor : '#A855F7';
  ctx.shadowBlur = flipRatio > 0 ? 18 * flipRatio : 6;
  ctx.lineWidth = flipRatio > 0 ? 3 + flipRatio * 2 : 2;
  ctx.setLineDash([10, 8]);
  ctx.beginPath();
  ctx.moveTo(PINBALL_CENTER_X, COURT_PADDING + 8);
  ctx.lineTo(PINBALL_CENTER_X, COURT_HEIGHT - COURT_PADDING - 8);
  ctx.stroke();
  ctx.setLineDash([]);

  // Central energy ring & directional wave when ball crosses sides!
  if (flipRatio > 0 && !reduceMotion) {
    const progress = 1 - flipRatio;
    const ringR = 14 + progress * 64;
    ctx.globalAlpha = flipRatio * 0.85;
    ctx.strokeStyle = flipColor;
    ctx.lineWidth = 3 * flipRatio;
    ctx.beginPath();
    ctx.arc(PINBALL_CENTER_X, pinball.gravityFlipY, ringR, 0, Math.PI * 2);
    ctx.stroke();

    // Directional pulse arrow showing new gravity pull
    drawGravityChevrons(
      ctx,
      PINBALL_CENTER_X + pinball.gravityFlipDir * (24 + progress * 44),
      pinball.gravityFlipY,
      pinball.gravityFlipDir,
      flipColor,
      flipRatio * 0.9
    );
  }
  ctx.restore();

  // 2. Drain hole pockets ("buracos") on left & right ends
  const drawDrainHole = (side: 1 | 2) => {
    const xStart = side === 1 ? COURT_PADDING : pinball.railX2;
    const width =
      side === 1 ? pinball.railX1 - COURT_PADDING : COURT_WIDTH - COURT_PADDING - pinball.railX2;
    const yStart = pinball.holeTopY + 4;
    const height = pinball.holeBottomY - pinball.holeTopY - 8;
    const accent = side === 1 ? 'rgba(239, 68, 68, 0.26)' : 'rgba(59, 130, 246, 0.26)';
    const edgeColor = side === 1 ? 'rgba(239, 68, 68, 0.55)' : 'rgba(59, 130, 246, 0.55)';

    const grad = ctx.createLinearGradient(
      side === 1 ? xStart : xStart + width,
      0,
      side === 1 ? xStart + width : xStart,
      0
    );
    grad.addColorStop(0, 'rgba(2, 6, 23, 0.94)');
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

    ctx.shadowBlur = 0;
    ctx.fillStyle = 'rgba(248, 250, 252, 0.25)';
    ctx.fillRect(x - 1.5, y1 + 6, 3, Math.max(8, y2 - y1 - 12));
    ctx.restore();
  };

  drawRail(pinball.railX1, COURT_PADDING, pinball.holeTopY, '#EF4444');
  drawRail(pinball.railX1, pinball.holeBottomY, COURT_HEIGHT - COURT_PADDING, '#EF4444');
  drawRail(pinball.railX2, COURT_PADDING, pinball.holeTopY, '#3B82F6');
  drawRail(pinball.railX2, pinball.holeBottomY, COURT_HEIGHT - COURT_PADDING, '#3B82F6');

  // 4. Angled Corner Funnel Guide Rails (guide balls down into flippers)
  for (const fn of pinball.funnels) {
    ctx.save();
    ctx.lineCap = 'round';
    ctx.shadowColor = fn.hitFlash > 0.2 ? '#FEF08A' : fn.color;
    ctx.shadowBlur = fn.hitFlash > 0.2 ? 16 : 8;
    ctx.strokeStyle = fn.hitFlash > 0.3 ? '#FFFFFF' : fn.color;
    ctx.lineWidth = fn.thickness;
    ctx.beginPath();
    ctx.moveTo(fn.x1, fn.y1);
    ctx.lineTo(fn.x2, fn.y2);
    ctx.stroke();

    ctx.shadowBlur = 0;
    ctx.strokeStyle = 'rgba(248, 250, 252, 0.55)';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(fn.x1, fn.y1);
    ctx.lineTo(fn.x2, fn.y2);
    ctx.stroke();
    ctx.restore();
  }

  // 5. Diamond Geometric Deflector Shapes
  for (const dm of pinball.diamonds) {
    const scale = (0.6 + 0.4 * t) * (1 + dm.hitFlash * 0.14);
    ctx.save();
    ctx.translate(dm.x, dm.y);
    ctx.scale(scale, scale);

    ctx.shadowColor = dm.hitFlash > 0.2 ? '#FACC15' : dm.color;
    ctx.shadowBlur = dm.hitFlash > 0.2 ? 22 : 11;

    ctx.beginPath();
    ctx.moveTo(0, -dm.ry);
    ctx.lineTo(dm.rx, 0);
    ctx.lineTo(0, dm.ry);
    ctx.lineTo(-dm.rx, 0);
    ctx.closePath();

    ctx.fillStyle = dm.hitFlash > 0.35 ? '#FDE047' : '#1E1B4B';
    ctx.fill();
    ctx.lineWidth = 2.4;
    ctx.strokeStyle = dm.hitFlash > 0.2 ? '#FFFFFF' : dm.color;
    ctx.stroke();

    // Inner faceted diamond core
    ctx.shadowBlur = 0;
    ctx.beginPath();
    ctx.moveTo(0, -dm.ry * 0.52);
    ctx.lineTo(dm.rx * 0.52, 0);
    ctx.lineTo(0, dm.ry * 0.52);
    ctx.lineTo(-dm.rx * 0.52, 0);
    ctx.closePath();
    ctx.fillStyle = dm.color;
    ctx.globalAlpha = t * 0.45;
    ctx.fill();
    ctx.restore();
  }

  // 6. Triangular Neon Slingshot Obstacles
  for (const tr of pinball.triangles) {
    ctx.save();
    ctx.shadowColor = tr.hitFlash > 0.2 ? '#FACC15' : tr.color;
    ctx.shadowBlur = tr.hitFlash > 0.2 ? 20 : 10;

    ctx.beginPath();
    tr.points.forEach((pt, idx) => {
      if (idx === 0) ctx.moveTo(pt.x, pt.y);
      else ctx.lineTo(pt.x, pt.y);
    });
    ctx.closePath();

    ctx.fillStyle = tr.hitFlash > 0.3 ? 'rgba(250, 204, 21, 0.35)' : 'rgba(15, 23, 42, 0.9)';
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = tr.hitFlash > 0.2 ? '#FFFFFF' : tr.color;
    ctx.stroke();

    // Highlight active slingshot kick face
    const pA = tr.points[tr.kickFaceEdge];
    const pB = tr.points[(tr.kickFaceEdge + 1) % 3];
    ctx.strokeStyle = tr.hitFlash > 0.2 ? '#FEF08A' : '#F8FAFC';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(pA.x, pA.y);
    ctx.lineTo(pB.x, pB.y);
    ctx.stroke();
    ctx.restore();
  }

  // 7. Classic Concentric Neon Pop Bumpers
  for (const b of pinball.bumpers) {
    const scale = (0.58 + 0.42 * t) * (1 + b.hitFlash * 0.16);
    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.scale(scale, scale);

    ctx.shadowColor = b.hitFlash > 0.2 ? '#FACC15' : b.color;
    ctx.shadowBlur = b.hitFlash > 0.2 ? 24 : 12;

    // Outer bumper ring
    ctx.beginPath();
    ctx.arc(0, 0, b.radius, 0, Math.PI * 2);
    ctx.fillStyle = b.hitFlash > 0.3 ? '#FEF08A' : '#1E293B';
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = b.hitFlash > 0.2 ? '#FFFFFF' : b.color;
    ctx.stroke();

    // Mid bright arcade ring
    ctx.shadowBlur = 0;
    ctx.beginPath();
    ctx.arc(0, 0, b.radius * 0.68, 0, Math.PI * 2);
    ctx.strokeStyle = '#F8FAFC';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Inner glowing bumper cap
    ctx.beginPath();
    ctx.arc(0, 0, b.radius * 0.42, 0, Math.PI * 2);
    ctx.fillStyle = b.hitFlash > 0.2 ? '#FFFFFF' : b.color;
    ctx.fill();
    ctx.restore();
  }

  // 8. Pinball Catapult Flippers ("pás / palhetas")
  for (const flipper of pinball.flippers) {
    const tipX = flipper.pivotX + Math.cos(flipper.angle) * flipper.length;
    const tipY = flipper.pivotY + Math.sin(flipper.angle) * flipper.length;
    const baseColor = flipper.side === 1 ? '#EF4444' : '#3B82F6';
    const lightColor = flipper.side === 1 ? '#FCA5A5' : '#93C5FD';

    ctx.save();
    ctx.shadowColor = flipper.flash > 0.2 ? '#FACC15' : baseColor;
    ctx.shadowBlur = flipper.active || flipper.flash > 0.2 ? 16 : 8;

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

    // Center gravity ridge + directional indicators
    for (let r = 3; r <= 22; r += 2) {
      putChar(r, 40, '|', pinball.gravityFlipTimer > 0 ? '#FACC15' : '#A855F7');
    }
    putChar(12, 22, '<', '#FB7185');
    putChar(12, 21, '<', '#FB7185');
    putChar(12, 58, '>', '#60A5FA');
    putChar(12, 59, '>', '#60A5FA');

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

    // Bumpers & Diamonds in TUI
    for (const b of pinball.bumpers) {
      const col = Math.round((b.x / COURT_WIDTH) * (COLS - 1));
      const row = Math.round((b.y / COURT_HEIGHT) * (ROWS - 1));
      const color = b.hitFlash > 0.2 ? '#FACC15' : b.color;
      putChar(row, col - 1, '(', color);
      putChar(row, col, 'O', color);
      putChar(row, col + 1, ')', color);
    }
    for (const dm of pinball.diamonds) {
      const col = Math.round((dm.x / COURT_WIDTH) * (COLS - 1));
      const row = Math.round((dm.y / COURT_HEIGHT) * (ROWS - 1));
      const color = dm.hitFlash > 0.2 ? '#FACC15' : dm.color;
      putChar(row, col - 1, '<', color);
      putChar(row, col, '>', color);
    }

    ctx.restore();
    return;
  }

  // Arcade HD Top Pinball Score & Timer Pill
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
