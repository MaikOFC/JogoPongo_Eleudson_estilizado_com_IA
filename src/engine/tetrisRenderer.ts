import { GameConfig, TetrisDuelState, TetrisPlayerState, TetrominoId } from '../types/game';
import { COURT_HEIGHT, COURT_WIDTH } from './pongEngine';
import {
  getGhostY,
  getShapeCells,
  TETRIS_COLS,
  TETRIS_ROWS,
  TETROMINO_COLORS,
} from './tetrisEngine';

function easeOutCubic(t: number): number {
  const clamped = Math.max(0, Math.min(1, t));
  return 1 - Math.pow(1 - clamped, 3);
}

function drawArcadeCell(
  ctx: CanvasRenderingContext2D,
  px: number,
  py: number,
  size: number,
  color: string,
  isFlash = false
): void {
  if (isFlash) {
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(px + 1, py + 1, size - 2, size - 2);
    return;
  }

  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.roundRect(px + 1, py + 1, size - 2, size - 2, 3);
  ctx.fill();

  // Top/left specular bevel
  ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
  ctx.fillRect(px + 2, py + 2, size - 4, 3);
  ctx.fillRect(px + 2, py + 2, 3, size - 4);

  // Bottom/right inner shade
  ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
  ctx.fillRect(px + 2, py + size - 5, size - 4, 3);
}

function drawNextPieceSquareArcade(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  nextType: TetrominoId,
  accentColor: string
): void {
  ctx.save();
  ctx.fillStyle = '#0F172A';
  ctx.strokeStyle = accentColor;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(x, y, size, size, 8);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#94A3B8';
  ctx.font = '700 10px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillText('PRÓXIMA', x + size / 2, y + 7);

  const cells = getShapeCells(nextType, 0);
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const [cx, cy] of cells) {
    if (cx < minX) minX = cx;
    if (cx > maxX) maxX = cx;
    if (cy < minY) minY = cy;
    if (cy > maxY) maxY = cy;
  }

  const pieceCols = maxX - minX + 1;
  const pieceRows = maxY - minY + 1;
  const cellSize = 17;
  const drawW = pieceCols * cellSize;
  const drawH = pieceRows * cellSize;
  const originX = x + (size - drawW) / 2;
  const originY = y + 22 + (size - 26 - drawH) / 2;
  const color = TETROMINO_COLORS[nextType];

  for (const [cx, cy] of cells) {
    const px = originX + (cx - minX) * cellSize;
    const py = originY + (cy - minY) * cellSize;
    drawArcadeCell(ctx, px, py, cellSize, color);
  }
  ctx.restore();
}

function drawPlayerBoardArcade(
  ctx: CanvasRenderingContext2D,
  player: TetrisPlayerState,
  boardX: number,
  boardY: number,
  cellSize: number,
  label: string,
  accentColor: string,
  garbageBarX: number
): void {
  const boardW = TETRIS_COLS * cellSize;
  const boardH = TETRIS_ROWS * cellSize;

  ctx.save();

  // Player Header above board
  ctx.fillStyle = accentColor;
  ctx.font = '700 14px "Barlow Condensed", sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'bottom';
  ctx.fillText(label, boardX, boardY - 8);

  ctx.fillStyle = '#CBD5E1';
  ctx.font = '600 12px "JetBrains Mono", monospace';
  ctx.textAlign = 'right';
  ctx.fillText(`${player.linesCleared} L`, boardX + boardW, boardY - 8);

  // Giant Board Frame
  ctx.fillStyle = '#070C17';
  ctx.fillRect(boardX, boardY, boardW, boardH);

  // Subtle internal grid
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.08)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let c = 1; c < TETRIS_COLS; c++) {
    const gx = boardX + c * cellSize;
    ctx.moveTo(gx, boardY);
    ctx.lineTo(gx, boardY + boardH);
  }
  for (let r = 1; r < TETRIS_ROWS; r++) {
    const gy = boardY + r * cellSize;
    ctx.moveTo(boardX, gy);
    ctx.lineTo(boardX + boardW, gy);
  }
  ctx.stroke();

  const flashSet = new Set(player.flashRows);

  // Placed blocks
  for (let r = 0; r < TETRIS_ROWS; r++) {
    const isFlash = flashSet.has(r);
    for (let c = 0; c < TETRIS_COLS; c++) {
      const cell = player.board[r][c];
      if (!cell) continue;
      const px = boardX + c * cellSize;
      const py = boardY + r * cellSize;
      drawArcadeCell(ctx, px, py, cellSize, TETROMINO_COLORS[cell], isFlash);
    }
  }

  // Ghost + Active Piece
  if (player.active && !player.toppedOut) {
    const ghostY = getGhostY(player.board, player.active);
    const cells = getShapeCells(player.active.type, player.active.rotation);
    const color = TETROMINO_COLORS[player.active.type];

    // Ghost outline
    if (ghostY !== player.active.y) {
      ctx.save();
      ctx.strokeStyle = color;
      ctx.globalAlpha = 0.35;
      ctx.lineWidth = 1.5;
      for (const [dx, dy] of cells) {
        const gx = player.active.x + dx;
        const gy = ghostY + dy;
        if (gy >= 0 && gy < TETRIS_ROWS) {
          ctx.strokeRect(
            boardX + gx * cellSize + 2,
            boardY + gy * cellSize + 2,
            cellSize - 4,
            cellSize - 4
          );
        }
      }
      ctx.restore();
    }

    // Active falling tetromino
    for (const [dx, dy] of cells) {
      const ax = player.active.x + dx;
      const ay = player.active.y + dy;
      if (ay >= 0 && ay < TETRIS_ROWS) {
        drawArcadeCell(
          ctx,
          boardX + ax * cellSize,
          boardY + ay * cellSize,
          cellSize,
          color
        );
      }
    }
  }

  // Topped Out dim veil
  if (player.toppedOut) {
    ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
    ctx.fillRect(boardX, boardY, boardW, boardH);
    ctx.fillStyle = '#F87171';
    ctx.font = '700 22px "Barlow Condensed", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('TOPO ATINGIDO', boardX + boardW / 2, boardY + boardH / 2);
  }

  // Glowing Border around giant playfield
  ctx.strokeStyle = player.toppedOut ? '#EF4444' : accentColor;
  ctx.lineWidth = 2.5;
  ctx.strokeRect(boardX, boardY, boardW, boardH);

  // Incoming Garbage Meter Bar
  const barW = 7;
  ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
  ctx.fillRect(garbageBarX, boardY, barW, boardH);
  if (player.pendingGarbage > 0) {
    const clamped = Math.min(TETRIS_ROWS, player.pendingGarbage);
    const fillH = clamped * cellSize;
    ctx.fillStyle = clamped >= 4 ? '#EF4444' : '#F97316';
    ctx.fillRect(garbageBarX, boardY + boardH - fillH, barW, fillH);
  }

  ctx.restore();
}

function drawPlayerSideStatsArcade(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  player: TetrisPlayerState,
  accentColor: string
): void {
  ctx.save();
  ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(x, y, w, 128, 8);
  ctx.fill();
  ctx.stroke();

  const cx = x + w / 2;
  ctx.textAlign = 'center';

  ctx.fillStyle = '#94A3B8';
  ctx.font = '600 10px "JetBrains Mono", monospace';
  ctx.fillText('LINHAS', cx, y + 20);
  ctx.fillStyle = '#F8FAFC';
  ctx.font = '700 20px "Barlow Condensed", sans-serif';
  ctx.fillText(String(player.linesCleared), cx, y + 42);

  ctx.fillStyle = '#94A3B8';
  ctx.font = '600 10px "JetBrains Mono", monospace';
  ctx.fillText('COMBO', cx, y + 66);
  ctx.fillStyle = player.combo > 1 ? '#FACC15' : accentColor;
  ctx.font = '700 18px "Barlow Condensed", sans-serif';
  ctx.fillText(player.combo > 0 ? `${player.combo}×` : '—', cx, y + 86);

  ctx.fillStyle = '#94A3B8';
  ctx.font = '600 10px "JetBrains Mono", monospace';
  ctx.fillText('LIXO NA FILA', cx, y + 107);
  ctx.fillStyle = player.pendingGarbage > 0 ? '#F97316' : '#64748B';
  ctx.font = '700 14px "JetBrains Mono", monospace';
  ctx.fillText(`+${player.pendingGarbage}`, cx, y + 122);

  ctx.restore();
}

function renderTetrisArcade(
  ctx: CanvasRenderingContext2D,
  duel: TetrisDuelState,
  config: GameConfig,
  reduceMotion: boolean
): void {
  const rawProgress = duel.transitionProgress;
  const t = reduceMotion ? 1 : easeOutCubic(rawProgress);

  // Smooth fade over the Pong court
  ctx.save();
  ctx.fillStyle = `rgba(7, 11, 20, ${0.93 * Math.min(1, rawProgress * 1.25)})`;
  ctx.fillRect(0, 0, COURT_WIDTH, COURT_HEIGHT);

  const cellSize = 23; // 10*23 = 230w, 20*23 = 460h
  const boardY = 56;
  const p1BoardX = 96;
  const p1NextX = 344;
  const nextSize = 92;
  const p2NextX = 524;
  const p2BoardX = 634;

  const p2Name =
    config.mode === 'LOCAL_2P'
      ? 'JOGADOR 2'
      : config.mode === 'ONLINE_P2P'
        ? 'JOGADOR 2 (ONLINE)'
        : 'CPU';

  // Left half (P1 Board + P1 Next Square) smooth slide/scale
  ctx.save();
  const leftShiftX = (1 - t) * -42;
  const scale = 0.86 + 0.14 * t;
  ctx.globalAlpha = Math.max(0, Math.min(1, t * 1.1));
  ctx.translate(265 + leftShiftX, COURT_HEIGHT / 2);
  ctx.scale(scale, scale);
  ctx.translate(-265, -COURT_HEIGHT / 2);

  drawPlayerBoardArcade(
    ctx,
    duel.p1,
    p1BoardX,
    boardY,
    cellSize,
    'JOGADOR 1',
    '#EF4444',
    p1BoardX - 13
  );
  drawNextPieceSquareArcade(
    ctx,
    p1NextX,
    boardY,
    nextSize,
    duel.p1.next,
    '#EF4444'
  );
  drawPlayerSideStatsArcade(
    ctx,
    p1NextX,
    boardY + nextSize + 14,
    nextSize,
    duel.p1,
    '#EF4444'
  );
  ctx.restore();

  // Right half (P2 Next Square + P2 Board) smooth slide/scale
  ctx.save();
  const rightShiftX = (1 - t) * 42;
  ctx.globalAlpha = Math.max(0, Math.min(1, t * 1.1));
  ctx.translate(695 + rightShiftX, COURT_HEIGHT / 2);
  ctx.scale(scale, scale);
  ctx.translate(-695, -COURT_HEIGHT / 2);

  drawNextPieceSquareArcade(
    ctx,
    p2NextX,
    boardY,
    nextSize,
    duel.p2.next,
    '#3B82F6'
  );
  drawPlayerSideStatsArcade(
    ctx,
    p2NextX,
    boardY + nextSize + 14,
    nextSize,
    duel.p2,
    '#3B82F6'
  );
  drawPlayerBoardArcade(
    ctx,
    duel.p2,
    p2BoardX,
    boardY,
    cellSize,
    p2Name,
    '#3B82F6',
    p2BoardX + TETRIS_COLS * cellSize + 6
  );
  ctx.restore();

  // Center Duel Status Column
  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, t));
  ctx.fillStyle = '#0F172A';
  ctx.strokeStyle = 'rgba(34, 211, 238, 0.45)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(444, 56, 72, 198, 10);
  ctx.fill();
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.fillStyle = '#22D3EE';
  ctx.font = '700 11px "JetBrains Mono", monospace';
  ctx.fillText('TETRIS', 480, 76);

  ctx.fillStyle = '#94A3B8';
  ctx.font = '600 9px "JetBrains Mono", monospace';
  ctx.fillText('TEMPO', 480, 98);
  ctx.fillStyle = '#F8FAFC';
  ctx.font = '700 18px "JetBrains Mono", monospace';
  ctx.fillText(`${duel.elapsed.toFixed(1)}s`, 480, 118);

  ctx.fillStyle = '#94A3B8';
  ctx.font = '600 9px "JetBrains Mono", monospace';
  ctx.fillText('VELOC.', 480, 144);
  ctx.fillStyle = '#FACC15';
  ctx.font = '700 17px "Barlow Condensed", sans-serif';
  ctx.fillText(`NV ${duel.level}`, 480, 164);

  // Rising garbage pressure indicator
  const pressureUrgent = duel.pressureTimer <= 2.5 && duel.phase === 'PLAYING';
  ctx.fillStyle = pressureUrgent ? '#F97316' : '#94A3B8';
  ctx.font = '600 9px "JetBrains Mono", monospace';
  ctx.fillText('SUBIDA', 480, 192);
  ctx.fillStyle = pressureUrgent ? '#EF4444' : '#CBD5E1';
  ctx.font = '700 14px "JetBrains Mono", monospace';
  ctx.fillText(`${Math.max(0, duel.pressureTimer).toFixed(1)}s`, 480, 212);

  // Compact Controls Cheat-sheet in lower center
  ctx.fillStyle = '#64748B';
  ctx.font = '600 9px "JetBrains Mono", monospace';
  ctx.fillText('GIRAR', 480, 326);
  ctx.fillStyle = '#CBD5E1';
  ctx.fillText('W / ↑', 480, 340);

  ctx.fillStyle = '#64748B';
  ctx.fillText('MOVER', 480, 366);
  ctx.fillStyle = '#CBD5E1';
  ctx.fillText('A·D / ←·→', 480, 380);

  ctx.fillStyle = '#64748B';
  ctx.fillText('CAIR', 480, 406);
  ctx.fillStyle = '#FACC15';
  ctx.fillText('ESPAÇO', 480, 420);
  ctx.restore();

  // Intro Transition Banner
  if (duel.phase === 'ENTERING') {
    ctx.save();
    ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
    ctx.strokeStyle = '#22D3EE';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(COURT_WIDTH / 2 - 180, COURT_HEIGHT / 2 - 42, 360, 84, 12);
    ctx.fill();
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.fillStyle = '#22D3EE';
    ctx.font = '700 30px "Barlow Condensed", sans-serif';
    ctx.fillText('DUELO DE TETRIS!', COURT_WIDTH / 2, COURT_HEIGHT / 2 - 6);
    ctx.fillStyle = '#E2E8F0';
    ctx.font = '600 12px "JetBrains Mono", monospace';
    ctx.fillText('AGUENTE MAIS TEMPO SEM ATINGIR O TOPO', COURT_WIDTH / 2, COURT_HEIGHT / 2 + 22);
    ctx.restore();
  }

  // Result Banner
  if (duel.phase === 'RESULT' && duel.winner) {
    ctx.save();
    ctx.fillStyle = 'rgba(15, 23, 42, 0.94)';
    ctx.strokeStyle = duel.winner === 1 ? '#EF4444' : '#3B82F6';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(COURT_WIDTH / 2 - 190, COURT_HEIGHT / 2 - 48, 380, 96, 12);
    ctx.fill();
    ctx.stroke();

    const winLabel =
      duel.winner === 1
        ? 'JOGADOR 1 VENCEU O TETRIS!'
        : `${p2Name} VENCEU O TETRIS!`;

    ctx.textAlign = 'center';
    ctx.fillStyle = '#FACC15';
    ctx.font = '700 28px "Barlow Condensed", sans-serif';
    ctx.fillText(winLabel, COURT_WIDTH / 2, COURT_HEIGHT / 2 - 10);
    ctx.fillStyle = '#10B981';
    ctx.font = '700 14px "JetBrains Mono", monospace';
    const rewardText =
      config.mode === 'SURVIVAL'
        ? duel.winner === 1
          ? '+500 PTS & +1 VIDA!'
          : '-1 VIDA · RETORNANDO AO PONGO'
        : '+3 PONTOS NO PLACAR!';
    ctx.fillText(rewardText, COURT_WIDTH / 2, COURT_HEIGHT / 2 + 22);
    ctx.restore();
  }

  ctx.restore();
}

function renderTetrisTui(
  ctx: CanvasRenderingContext2D,
  duel: TetrisDuelState,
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

  const p2Label =
    config.mode === 'LOCAL_2P'
      ? 'J2'
      : config.mode === 'ONLINE_P2P'
        ? 'J2-ON'
        : 'CPU';
  putText(0, 22, ` TETRIS DUEL  |  NV ${duel.level}  |  ${duel.elapsed.toFixed(1)}s `, '#22C55E');

  const drawTuiBoard = (player: TetrisPlayerState, leftCol: number, borderColor: string, label: string) => {
    putText(1, leftCol, label, borderColor);
    putChar(2, leftCol, '╔', borderColor);
    putChar(2, leftCol + 21, '╗', borderColor);
    putChar(23, leftCol, '╚', borderColor);
    putChar(23, leftCol + 21, '╝', borderColor);
    for (let c = 1; c <= 20; c++) {
      putChar(2, leftCol + c, '═', borderColor);
      putChar(23, leftCol + c, '═', borderColor);
    }
    for (let r = 3; r <= 22; r++) {
      putChar(r, leftCol, '║', borderColor);
      putChar(r, leftCol + 21, '║', borderColor);
    }

    const activeSet = new Map<string, TetrominoId>();
    if (player.active && !player.toppedOut) {
      for (const [dx, dy] of getShapeCells(player.active.type, player.active.rotation)) {
        const ax = player.active.x + dx;
        const ay = player.active.y + dy;
        if (ay >= 0 && ay < TETRIS_ROWS && ax >= 0 && ax < TETRIS_COLS) {
          activeSet.set(`${ax},${ay}`, player.active.type);
        }
      }
    }

    for (let r = 0; r < TETRIS_ROWS; r++) {
      for (let c = 0; c < TETRIS_COLS; c++) {
        const activeCell = activeSet.get(`${c},${r}`);
        const cell = activeCell ?? player.board[r][c];
        if (cell) {
          const color = TETROMINO_COLORS[cell];
          putChar(3 + r, leftCol + 1 + c * 2, '[', color);
          putChar(3 + r, leftCol + 2 + c * 2, ']', color);
        }
      }
    }
  };

  const drawTuiNext = (nextType: TetrominoId, leftCol: number, borderColor: string) => {
    putText(2, leftCol, 'PROX', '#94A3B8');
    putChar(3, leftCol, '╔', borderColor);
    putChar(3, leftCol + 9, '╗', borderColor);
    putChar(8, leftCol, '╚', borderColor);
    putChar(8, leftCol + 9, '╝', borderColor);
    for (let c = 1; c <= 8; c++) {
      putChar(3, leftCol + c, '═', borderColor);
      putChar(8, leftCol + c, '═', borderColor);
    }
    for (let r = 4; r <= 7; r++) {
      putChar(r, leftCol, '║', borderColor);
      putChar(r, leftCol + 9, '║', borderColor);
    }
    const color = TETROMINO_COLORS[nextType];
    for (const [cx, cy] of getShapeCells(nextType, 0)) {
      putChar(4 + cy, leftCol + 1 + cx * 2, '[', color);
      putChar(4 + cy, leftCol + 2 + cx * 2, ']', color);
    }
  };

  drawTuiBoard(duel.p1, 5, '#EF4444', `J1 (${duel.p1.linesCleared}L)`);
  drawTuiNext(duel.p1.next, 29, '#EF4444');
  drawTuiNext(duel.p2.next, 41, '#3B82F6');
  drawTuiBoard(duel.p2, 53, '#3B82F6', `${p2Label} (${duel.p2.linesCleared}L)`);

  if (duel.phase === 'RESULT' && duel.winner) {
    putText(12, 24, ` VENCEDOR: ${duel.winner === 1 ? 'JOGADOR 1' : p2Label} (+3 PTS) `, '#FACC15');
  }

  ctx.restore();
}

export function renderTetrisDuel(
  ctx: CanvasRenderingContext2D,
  duel: TetrisDuelState,
  config: GameConfig,
  reduceMotion: boolean
): void {
  if (config.theme === 'TUI_CLASSIC') {
    renderTetrisTui(ctx, duel, config);
  } else {
    renderTetrisArcade(ctx, duel, config, reduceMotion);
  }
}
