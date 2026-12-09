import { GameConfig, MazeDirection, PacManDuelState } from '../types/game';
import {
  isWallTile,
  MAZE_COLS,
  MAZE_ROWS,
  PACMAN_MAZE_LAYOUT,
  TUNNEL_ROW,
} from './pacmanEngine';
import { COURT_HEIGHT, COURT_WIDTH } from './pongEngine';

function easeOutCubic(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return 1 - Math.pow(1 - c, 3);
}

function dirToAngle(dir: MazeDirection): number {
  switch (dir) {
    case 'RIGHT':
      return 0;
    case 'DOWN':
      return Math.PI / 2;
    case 'LEFT':
      return Math.PI;
    case 'UP':
      return -Math.PI / 2;
    default:
      return 0;
  }
}

function drawLightningBolt(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  scale: number,
  pulse: number
): void {
  ctx.save();
  const s = scale * (1 + Math.sin(pulse) * 0.12);
  ctx.translate(cx, cy);
  ctx.scale(s, s);

  // Electric glow halo
  ctx.beginPath();
  ctx.arc(0, 0, 12, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(34, 211, 238, 0.2)';
  ctx.fill();

  ctx.shadowColor = '#22D3EE';
  ctx.shadowBlur = 12;
  ctx.fillStyle = '#38BDF8';
  ctx.strokeStyle = '#FACC15';
  ctx.lineWidth = 1.4;

  ctx.beginPath();
  ctx.moveTo(2, -10);
  ctx.lineTo(-6, 1);
  ctx.lineTo(-1, 1);
  ctx.lineTo(-3, 10);
  ctx.lineTo(6, -1);
  ctx.lineTo(1, -1);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function renderPacManArcade(
  ctx: CanvasRenderingContext2D,
  duel: PacManDuelState,
  config: GameConfig,
  reduceMotion: boolean
): void {
  const rawProgress = duel.transitionProgress;
  const t = reduceMotion ? 1 : easeOutCubic(rawProgress);

  ctx.save();
  ctx.fillStyle = `rgba(6, 9, 18, ${0.95 * Math.min(1, rawProgress * 1.25)})`;
  ctx.fillRect(0, 0, COURT_WIDTH, COURT_HEIGHT);

  const tile = 27; // 25*27 = 675w, 17*27 = 459h
  const mazeW = MAZE_COLS * tile;
  const mazeH = MAZE_ROWS * tile;
  const mazeX = (COURT_WIDTH - mazeW) / 2;
  const mazeY = 58;

  const p2Label =
    config.mode === 'LOCAL_2P'
      ? 'FANTASMA (J2)'
      : config.mode === 'ONLINE_P2P'
        ? 'FANTASMA (ON)'
        : 'FANTASMA (CPU)';

  // Smooth zoom-in transition
  ctx.save();
  const scale = 0.85 + 0.15 * t;
  ctx.globalAlpha = Math.max(0, Math.min(1, t * 1.1));
  ctx.translate(COURT_WIDTH / 2, COURT_HEIGHT / 2);
  ctx.scale(scale, scale);
  ctx.translate(-COURT_WIDTH / 2, -COURT_HEIGHT / 2);

  // Top Status Bar
  ctx.textBaseline = 'middle';
  ctx.font = '700 14px "JetBrains Mono", monospace';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#FACC15';
  ctx.fillText(
    `PAC-MAN (J1) · BOLINHAS: ${duel.totalPellets - duel.pelletsEaten}/${duel.totalPellets}`,
    mazeX,
    30
  );

  ctx.textAlign = 'right';
  if (duel.ghostBoostTimer > 0) {
    ctx.fillStyle = '#22D3EE';
    ctx.fillText(
      `⚡ TURBO FANTASMA: ${duel.ghostBoostTimer.toFixed(1)}s`,
      mazeX + mazeW,
      30
    );
  } else {
    ctx.fillStyle = '#60A5FA';
    ctx.fillText(p2Label, mazeX + mazeW, 30);
  }

  // Maze Background
  ctx.fillStyle = '#040711';
  ctx.fillRect(mazeX, mazeY, mazeW, mazeH);

  // Subtle Warp Tunnel indicators on Row 8 left & right
  const tunnelY = mazeY + TUNNEL_ROW * tile;
  ctx.fillStyle = 'rgba(34, 211, 238, 0.18)';
  ctx.fillRect(mazeX - 8, tunnelY + 2, 14, tile - 4);
  ctx.fillRect(mazeX + mazeW - 6, tunnelY + 2, 14, tile - 4);
  ctx.fillStyle = '#22D3EE';
  ctx.font = '700 12px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillText('⇄', mazeX - 10, tunnelY + tile / 2 + 1);
  ctx.fillText('⇄', mazeX + mazeW + 10, tunnelY + tile / 2 + 1);

  // Maze Classic Neon Blue Walls
  for (let r = 0; r < MAZE_ROWS; r++) {
    for (let c = 0; c < MAZE_COLS; c++) {
      if (PACMAN_MAZE_LAYOUT[r][c] !== '#') continue;
      const wx = mazeX + c * tile;
      const wy = mazeY + r * tile;

      ctx.fillStyle = '#0F2557';
      ctx.fillRect(wx + 1, wy + 1, tile - 2, tile - 2);

      // Draw crisp outer edges only where neighboring a corridor
      ctx.strokeStyle = '#3B82F6';
      ctx.lineWidth = 2;
      ctx.beginPath();
      if (!isWallTile(c, r - 1)) {
        ctx.moveTo(wx + 2, wy + 2);
        ctx.lineTo(wx + tile - 2, wy + 2);
      }
      if (!isWallTile(c, r + 1)) {
        ctx.moveTo(wx + 2, wy + tile - 2);
        ctx.lineTo(wx + tile - 2, wy + tile - 2);
      }
      if (!isWallTile(c - 1, r)) {
        ctx.moveTo(wx + 2, wy + 2);
        ctx.lineTo(wx + 2, wy + tile - 2);
      }
      if (!isWallTile(c + 1, r)) {
        ctx.moveTo(wx + tile - 2, wy + 2);
        ctx.lineTo(wx + tile - 2, wy + tile - 2);
      }
      ctx.stroke();
    }
  }

  // Pellets ("bolinhas")
  ctx.fillStyle = '#FDE68A';
  for (let r = 0; r < MAZE_ROWS; r++) {
    for (let c = 0; c < MAZE_COLS; c++) {
      if (!duel.pellets[r][c]) continue;
      const px = mazeX + (c + 0.5) * tile;
      const py = mazeY + (r + 0.5) * tile;
      ctx.beginPath();
      ctx.arc(px, py, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Ghost-only Lightning Bolt Power-Up ("raiozinho")
  if (duel.lightning) {
    const lx = mazeX + (duel.lightning.col + 0.5) * tile;
    const ly = mazeY + (duel.lightning.row + 0.5) * tile;
    drawLightningBolt(ctx, lx, ly, 1.0, duel.lightningPulse);
  }

  // Pac-Man (Player 1)
  {
    const px = mazeX + (duel.pacman.x + 0.5) * tile;
    const py = mazeY + (duel.pacman.y + 0.5) * tile;
    const radius = tile * 0.43;
    const faceDir =
      duel.pacman.dir !== 'NONE'
        ? duel.pacman.dir
        : duel.pacman.facingDir && duel.pacman.facingDir !== 'NONE'
          ? duel.pacman.facingDir
          : 'RIGHT';
    const angle = dirToAngle(faceDir);
    const mouth = 0.14 + Math.abs(Math.sin(duel.pacman.chompPhase)) * 0.42;

    ctx.save();
    ctx.shadowColor = '#FACC15';
    ctx.shadowBlur = 12;
    ctx.translate(px, py);
    ctx.rotate(angle);
    ctx.fillStyle = '#FACC15';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, radius, mouth, Math.PI * 2 - mouth);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // Ghost (Player 2)
  {
    const gx = mazeX + (duel.ghost.x + 0.5) * tile;
    const gy = mazeY + (duel.ghost.y + 0.5) * tile;
    const r = tile * 0.43;
    const isBoosted = duel.ghostBoostTimer > 0;
    const ghostColor = isBoosted ? '#22D3EE' : '#EF4444';

    ctx.save();
    ctx.shadowColor = isBoosted ? '#38BDF8' : '#EF4444';
    ctx.shadowBlur = isBoosted ? 20 : 10;

    if (isBoosted) {
      ctx.strokeStyle = '#FACC15';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(gx, gy, r + 4 + Math.sin(duel.lightningPulse * 2) * 1.5, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.fillStyle = ghostColor;
    ctx.beginPath();
    ctx.arc(gx, gy - 2, r, Math.PI, 0, false);
    ctx.lineTo(gx + r, gy + r);
    ctx.lineTo(gx + r * 0.35, gy + r * 0.65);
    ctx.lineTo(gx, gy + r);
    ctx.lineTo(gx - r * 0.35, gy + r * 0.65);
    ctx.lineTo(gx - r, gy + r);
    ctx.closePath();
    ctx.fill();

    // Eyes looking in travel / facing direction
    ctx.shadowBlur = 0;
    const ghostFace =
      duel.ghost.dir !== 'NONE'
        ? duel.ghost.dir
        : duel.ghost.facingDir ?? 'NONE';
    const eyeShiftX =
      ghostFace === 'LEFT' ? -2 : ghostFace === 'RIGHT' ? 2 : 0;
    const eyeShiftY =
      ghostFace === 'UP' ? -2 : ghostFace === 'DOWN' ? 2 : 0;

    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(gx - 4, gy - 3, 3.3, 0, Math.PI * 2);
    ctx.arc(gx + 4, gy - 3, 3.3, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#0F172A';
    ctx.beginPath();
    ctx.arc(gx - 4 + eyeShiftX, gy - 3 + eyeShiftY, 1.7, 0, Math.PI * 2);
    ctx.arc(gx + 4 + eyeShiftX, gy - 3 + eyeShiftY, 1.7, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  ctx.restore();

  // Intro Banner
  if (duel.phase === 'ENTERING') {
    ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
    ctx.strokeStyle = '#FACC15';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(COURT_WIDTH / 2 - 190, COURT_HEIGHT / 2 - 44, 380, 88, 12);
    ctx.fill();
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.fillStyle = '#FACC15';
    ctx.font = '700 28px "Barlow Condensed", sans-serif';
    ctx.fillText('DUELO PAC-MAN!', COURT_WIDTH / 2, COURT_HEIGHT / 2 - 8);
    ctx.fillStyle = '#E2E8F0';
    ctx.font = '600 12px "JetBrains Mono", monospace';
    ctx.fillText('J1 COLETA BOLINHAS · J2 PEGUE O RAIO ⚡!', COURT_WIDTH / 2, COURT_HEIGHT / 2 + 22);
  }

  // Result Banner
  if (duel.phase === 'RESULT' && duel.winner) {
    ctx.fillStyle = 'rgba(15, 23, 42, 0.94)';
    ctx.strokeStyle = duel.winner === 1 ? '#FACC15' : '#EF4444';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(COURT_WIDTH / 2 - 195, COURT_HEIGHT / 2 - 48, 390, 96, 12);
    ctx.fill();
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.fillStyle = duel.winner === 1 ? '#FACC15' : '#F87171';
    ctx.font = '700 28px "Barlow Condensed", sans-serif';
    ctx.fillText(
      duel.winner === 1
        ? 'PAC-MAN COLETOU TODAS!'
        : `${p2Label} ENCURRALOU PAC-MAN!`,
      COURT_WIDTH / 2,
      COURT_HEIGHT / 2 - 10
    );
    ctx.fillStyle = '#10B981';
    ctx.font = '700 14px "JetBrains Mono", monospace';
    ctx.fillText(
      config.mode === 'SURVIVAL'
        ? duel.winner === 1
          ? '+500 PTS & +1 VIDA!'
          : '-1 VIDA · RETORNANDO AO PONGO'
        : '+3 PONTOS NO PLACAR!',
      COURT_WIDTH / 2,
      COURT_HEIGHT / 2 + 22
    );
  }

  ctx.restore();
}

function renderPacManTui(
  ctx: CanvasRenderingContext2D,
  duel: PacManDuelState,
  config: GameConfig
): void {
  ctx.save();
  ctx.fillStyle = `rgba(7, 11, 18, ${0.95 * Math.min(1, duel.transitionProgress * 1.3)})`;
  ctx.fillRect(0, 0, COURT_WIDTH, COURT_HEIGHT);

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

  const putText = (row: number, startCol: number, text: string, color: string) => {
    for (let i = 0; i < text.length; i++) {
      putChar(row, startCol + i, text[i], color);
    }
  };

  const p2Label = config.mode === 'LOCAL_2P' ? 'J2' : 'CPU';
  putText(
    0,
    18,
    ` PAC-MAN  |  BOLINHAS ${duel.totalPellets - duel.pelletsEaten}/${duel.totalPellets}  |  ${duel.ghostBoostTimer > 0 ? 'TURBO!' : p2Label} `,
    '#FACC15'
  );

  const offsetCol = Math.floor((COLS - MAZE_COLS * 2) / 2);
  const offsetRow = 3;

  for (let r = 0; r < MAZE_ROWS; r++) {
    for (let c = 0; c < MAZE_COLS; c++) {
      const ch = PACMAN_MAZE_LAYOUT[r][c];
      if (ch === '#') {
        putChar(offsetRow + r, offsetCol + c * 2, '#', '#3B82F6');
        putChar(offsetRow + r, offsetCol + c * 2 + 1, '#', '#3B82F6');
      } else if (duel.pellets[r][c]) {
        putChar(offsetRow + r, offsetCol + c * 2, '·', '#FDE68A');
      }
    }
  }

  if (duel.lightning) {
    putChar(
      offsetRow + duel.lightning.row,
      offsetCol + duel.lightning.col * 2,
      '⚡',
      '#22D3EE'
    );
  }

  putChar(
    offsetRow + Math.round(duel.pacman.y),
    offsetCol + Math.round(duel.pacman.x) * 2,
    'C',
    '#FACC15'
  );
  putChar(
    offsetRow + Math.round(duel.ghost.y),
    offsetCol + Math.round(duel.ghost.x) * 2,
    'M',
    duel.ghostBoostTimer > 0 ? '#22D3EE' : '#EF4444'
  );

  if (duel.phase === 'RESULT' && duel.winner) {
    putText(
      12,
      24,
      duel.winner === 1 ? ' PAC-MAN VENCEU (+3 PTS) ' : ` ${p2Label} VENCEU (+3 PTS) `,
      '#FACC15'
    );
  }

  ctx.restore();
}

export function renderPacManDuel(
  ctx: CanvasRenderingContext2D,
  duel: PacManDuelState,
  config: GameConfig,
  reduceMotion: boolean
): void {
  if (config.theme === 'TUI_CLASSIC') {
    renderPacManTui(ctx, duel, config);
  } else {
    renderPacManArcade(ctx, duel, config, reduceMotion);
  }
}
