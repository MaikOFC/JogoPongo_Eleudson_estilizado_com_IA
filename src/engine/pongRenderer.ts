import {
  GameConfig,
  GuardianPet,
  PinballFlipper,
  PowerUpType,
  WorldState,
} from '../types/game';
import {
  COURT_HEIGHT,
  COURT_PADDING,
  COURT_WIDTH,
  PET_HOLD_DURATION,
  PINBALL_HOLE_LEFT_X,
  PINBALL_HOLE_RIGHT_X,
  PINBALL_LEFT_X,
  PINBALL_RIGHT_X,
} from './pongEngine';

const ORB_META: Record<PowerUpType, { color: string; symbol: string; tuiChar: string }> = {
  EXPAND_PADDLE: { color: '#10B981', symbol: '+', tuiChar: '+' },
  MULTI_BALL: { color: '#FACC15', symbol: '×2', tuiChar: '2' },
  SHIELD: { color: '#06B6D4', symbol: '◈', tuiChar: 'S' },
  TURBO_BALL: { color: '#F97316', symbol: '⚡', tuiChar: '!' },
  GUARDIAN_PET: { color: '#F472B6', symbol: 'P', tuiChar: 'P' },
  PINBALL_ARENA: { color: '#C084FC', symbol: '◎', tuiChar: 'B' },
};

function easeOutCubic(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return 1 - Math.pow(1 - c, 3);
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function drawFlipperArcade(
  ctx: CanvasRenderingContext2D,
  flipper: PinballFlipper,
  color: string,
  alpha: number
): void {
  const tipX = flipper.pivotX + Math.cos(flipper.currentAngle) * flipper.length;
  const tipY = flipper.pivotY + Math.sin(flipper.currentAngle) * flipper.length;

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.lineCap = 'round';
  ctx.shadowColor = color;
  ctx.shadowBlur = 10;

  ctx.strokeStyle = color;
  ctx.lineWidth = 14;
  ctx.beginPath();
  ctx.moveTo(flipper.pivotX, flipper.pivotY);
  ctx.lineTo(tipX, tipY);
  ctx.stroke();

  ctx.shadowBlur = 0;
  ctx.strokeStyle = 'rgba(255,255,255,0.45)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(flipper.pivotX, flipper.pivotY);
  ctx.lineTo(tipX, tipY);
  ctx.stroke();

  ctx.fillStyle = '#F8FAFC';
  ctx.beginPath();
  ctx.arc(flipper.pivotX, flipper.pivotY, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawPinballCabinetArcade(
  ctx: CanvasRenderingContext2D,
  world: WorldState,
  t: number
): void {
  const leftX = lerp(COURT_PADDING, PINBALL_LEFT_X, t);
  const rightX = lerp(COURT_WIDTH - COURT_PADDING, PINBALL_RIGHT_X, t);
  const topY = COURT_PADDING;
  const bottomY = COURT_HEIGHT - COURT_PADDING;
  const cabinetW = rightX - leftX;
  const cabinetH = bottomY - topY;
  const elementAlpha = Math.max(0, Math.min(1, (t - 0.25) / 0.75));

  // Dim outer side margins as walls narrow inward
  if (t > 0.02) {
    ctx.save();
    ctx.fillStyle = `rgba(7, 11, 18, ${0.72 * t})`;
    ctx.fillRect(COURT_PADDING, topY, leftX - COURT_PADDING, cabinetH);
    ctx.fillRect(rightX, topY, COURT_WIDTH - COURT_PADDING - rightX, cabinetH);
    ctx.restore();
  }

  // Cabinet inner tint
  ctx.save();
  ctx.fillStyle = `rgba(17, 16, 36, ${0.9 * t})`;
  ctx.fillRect(leftX, topY, cabinetW, cabinetH);
  ctx.restore();

  // Horizontal Center of Gravity Horizon (y = 270)
  ctx.save();
  ctx.globalAlpha = 0.35 + 0.65 * t;
  ctx.strokeStyle = '#C084FC';
  ctx.lineWidth = 3;
  ctx.shadowColor = '#C084FC';
  ctx.shadowBlur = 14;
  ctx.setLineDash([12, 10]);
  ctx.beginPath();
  ctx.moveTo(leftX + 6, COURT_HEIGHT / 2);
  ctx.lineTo(rightX - 6, COURT_HEIGHT / 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();

  if (elementAlpha > 0.02) {
    // Gravity pull directional chevrons above (UP) and below (DOWN) center horizon
    ctx.save();
    ctx.globalAlpha = 0.42 * elementAlpha;
    ctx.fillStyle = '#E9D5FF';
    ctx.font = '700 13px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let gx = PINBALL_LEFT_X + 70; gx <= PINBALL_RIGHT_X - 70; gx += 85) {
      ctx.fillText('▲', gx, COURT_HEIGHT / 2 - 20);
      ctx.fillText('▼', gx, COURT_HEIGHT / 2 + 20);
    }
    ctx.restore();

    // Hole glow zones (Top = J2 hole, Bottom = J1 hole)
    ctx.save();
    ctx.globalAlpha = elementAlpha;
    const holeW = PINBALL_HOLE_RIGHT_X - PINBALL_HOLE_LEFT_X;

    // Top hole (P2 goal to defend)
    const topGrad = ctx.createLinearGradient(0, topY, 0, topY + 28);
    topGrad.addColorStop(0, 'rgba(59, 130, 246, 0.55)');
    topGrad.addColorStop(1, 'rgba(59, 130, 246, 0)');
    ctx.fillStyle = topGrad;
    ctx.fillRect(PINBALL_HOLE_LEFT_X, topY, holeW, 28);

    // Bottom hole (P1 goal to defend)
    const botGrad = ctx.createLinearGradient(0, bottomY - 28, 0, bottomY);
    botGrad.addColorStop(0, 'rgba(239, 68, 68, 0)');
    botGrad.addColorStop(1, 'rgba(239, 68, 68, 0.55)');
    ctx.fillStyle = botGrad;
    ctx.fillRect(PINBALL_HOLE_LEFT_X, bottomY - 28, holeW, 28);
    ctx.restore();

    // Funnel Guide Rails
    ctx.save();
    ctx.globalAlpha = elementAlpha;
    ctx.strokeStyle = '#38BDF8';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(PINBALL_LEFT_X, 402);
    ctx.lineTo(368, 466);
    ctx.moveTo(PINBALL_RIGHT_X, 402);
    ctx.lineTo(592, 466);
    ctx.moveTo(PINBALL_LEFT_X, 138);
    ctx.lineTo(368, 74);
    ctx.moveTo(PINBALL_RIGHT_X, 138);
    ctx.lineTo(592, 74);
    ctx.stroke();
    ctx.restore();

    // Bumpers / Obstacles
    for (const b of world.pinballBumpers) {
      const scale = (0.7 + 0.3 * elementAlpha) * (1 + b.hitFlash * 0.2);
      const r = b.radius * scale;

      ctx.save();
      ctx.globalAlpha = elementAlpha;
      ctx.beginPath();
      ctx.arc(b.x, b.y, r + 6, 0, Math.PI * 2);
      ctx.fillStyle = `${b.color}28`;
      ctx.fill();

      ctx.shadowColor = b.color;
      ctx.shadowBlur = b.hitFlash > 0 ? 20 : 8;
      ctx.beginPath();
      ctx.arc(b.x, b.y, r, 0, Math.PI * 2);
      ctx.fillStyle = b.hitFlash > 0.35 ? '#FFFFFF' : '#1E293B';
      ctx.fill();
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = b.color;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(b.x, b.y, r * 0.48, 0, Math.PI * 2);
      ctx.fillStyle = b.color;
      ctx.fill();
      ctx.restore();
    }

    // Flippers: Bottom (J1 Red) & Top (J2 Blue)
    drawFlipperArcade(ctx, world.flippers.p1Left, '#EF4444', elementAlpha);
    drawFlipperArcade(ctx, world.flippers.p1Right, '#EF4444', elementAlpha);
    drawFlipperArcade(ctx, world.flippers.p2Left, '#3B82F6', elementAlpha);
    drawFlipperArcade(ctx, world.flippers.p2Right, '#3B82F6', elementAlpha);
  }

  // Cabinet Borders with Top & Bottom Center Hole Openings
  ctx.save();
  ctx.strokeStyle = '#C084FC';
  ctx.lineWidth = 4;
  ctx.beginPath();
  // Left wall
  ctx.moveTo(leftX, topY);
  ctx.lineTo(leftX, bottomY);
  // Right wall
  ctx.moveTo(rightX, topY);
  ctx.lineTo(rightX, bottomY);
  // Top solid segments outside center hole
  ctx.moveTo(leftX, topY);
  ctx.lineTo(Math.max(leftX, PINBALL_HOLE_LEFT_X), topY);
  ctx.moveTo(Math.min(rightX, PINBALL_HOLE_RIGHT_X), topY);
  ctx.lineTo(rightX, topY);
  // Bottom solid segments outside center hole
  ctx.moveTo(leftX, bottomY);
  ctx.lineTo(Math.max(leftX, PINBALL_HOLE_LEFT_X), bottomY);
  ctx.moveTo(Math.min(rightX, PINBALL_HOLE_RIGHT_X), bottomY);
  ctx.lineTo(rightX, bottomY);
  ctx.stroke();
  ctx.restore();

  // Side hints during transition / active mode
  ctx.save();
  ctx.globalAlpha = Math.max(0.25, elementAlpha);
  ctx.font = '700 12px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  if (world.pinballPhase === 'ENTERING') {
    ctx.fillStyle = '#FACC15';
    ctx.fillText('MODO PINBALL INICIANDO...', COURT_WIDTH / 2, COURT_HEIGHT / 2 - 44);
  } else if (world.pinballPhase === 'ACTIVE') {
    ctx.fillStyle = '#93C5FD';
    ctx.fillText('BURACO J2', COURT_WIDTH / 2, topY + 18);
    ctx.fillStyle = '#FCA5A5';
    ctx.fillText('BURACO J1 (ESQ / DIR)', COURT_WIDTH / 2, bottomY - 12);
  }
  ctx.restore();
}

function drawGuardianPetArcade(
  ctx: CanvasRenderingContext2D,
  pet: GuardianPet,
  side: 1 | 2
): void {
  if (!pet.active) return;

  const isHolding = pet.holdingBallId !== null;
  const dir = side === 1 ? 1 : -1;
  const accentColor = side === 1 ? '#FB7185' : '#60A5FA';

  ctx.save();

  if (isHolding) {
    const aimAngle = Math.max(-0.62, Math.min(0.62, pet.aimOffsetY / 320));
    const lineLen = 135;
    ctx.strokeStyle = 'rgba(244, 114, 182, 0.55)';
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.moveTo(pet.x, pet.y);
    ctx.lineTo(
      pet.x + Math.cos(aimAngle) * lineLen * dir,
      pet.y + Math.sin(aimAngle) * lineLen
    );
    ctx.stroke();
    ctx.setLineDash([]);

    const progress = Math.max(0, Math.min(1, pet.holdTimer / PET_HOLD_DURATION));
    ctx.strokeStyle = '#FACC15';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(
      pet.x,
      pet.y,
      23,
      -Math.PI / 2,
      -Math.PI / 2 + Math.PI * 2 * progress
    );
    ctx.stroke();
  }

  ctx.shadowColor = '#F472B6';
  ctx.shadowBlur = isHolding ? 16 : 8;
  ctx.fillStyle = isHolding ? '#F472B6' : '#1E293B';
  ctx.strokeStyle = '#F472B6';
  ctx.lineWidth = 2.5;

  ctx.beginPath();
  ctx.arc(pet.x, pet.y, isHolding ? 16 : 14, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#F472B6';
  ctx.beginPath();
  ctx.moveTo(pet.x - 9, pet.y - 9);
  ctx.lineTo(pet.x - 13, pet.y - 19);
  ctx.lineTo(pet.x - 2, pet.y - 13);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(pet.x + 9, pet.y - 9);
  ctx.lineTo(pet.x + 13, pet.y - 19);
  ctx.lineTo(pet.x + 2, pet.y - 13);
  ctx.closePath();
  ctx.fill();

  ctx.shadowBlur = 0;
  ctx.fillStyle = isHolding ? '#0F172A' : accentColor;
  ctx.beginPath();
  ctx.arc(pet.x + dir * 4, pet.y - 4, 2.5, 0, Math.PI * 2);
  ctx.fill();

  if (isHolding) {
    ctx.fillStyle = '#FACC15';
    ctx.beginPath();
    ctx.arc(pet.x + dir * 4, pet.y + 4, 4.5, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.strokeStyle = '#F8FAFC';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(pet.x + dir * 3, pet.y + 3, 4, 0.1 * Math.PI, 0.9 * Math.PI);
    ctx.stroke();
  }

  ctx.restore();
}

function drawArcadeCourt(
  ctx: CanvasRenderingContext2D,
  world: WorldState,
  config: GameConfig
): void {
  ctx.fillStyle = '#090E1A';
  ctx.fillRect(0, 0, COURT_WIDTH, COURT_HEIGHT);

  const innerX = COURT_PADDING;
  const innerY = COURT_PADDING;
  const innerW = COURT_WIDTH - COURT_PADDING * 2;
  const innerH = COURT_HEIGHT - COURT_PADDING * 2;

  ctx.fillStyle = '#0F172A';
  ctx.fillRect(innerX, innerY, innerW, innerH);

  ctx.strokeStyle = 'rgba(148, 163, 184, 0.05)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let gx = innerX + 60; gx < innerX + innerW; gx += 60) {
    ctx.moveTo(gx, innerY);
    ctx.lineTo(gx, innerY + innerH);
  }
  for (let gy = innerY + 60; gy < innerY + innerH; gy += 60) {
    ctx.moveTo(innerX, gy);
    ctx.lineTo(innerX + innerW, gy);
  }
  ctx.stroke();

  const pinballT =
    world.pinballPhase === 'NONE' ? 0 : easeOutCubic(world.pinballTransition);
  const pongAlpha = 1 - pinballT;

  // Normal Pong Elements (fade smoothly out during ENTERING, fade back in during EXITING)
  if (pongAlpha > 0.02) {
    ctx.save();
    ctx.globalAlpha = pongAlpha;

    ctx.strokeStyle = 'rgba(168, 85, 247, 0.25)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(COURT_WIDTH / 2, COURT_HEIGHT / 2, 58, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(168, 85, 247, 0.45)';
    ctx.lineWidth = 3;
    ctx.setLineDash([12, 12]);
    ctx.beginPath();
    ctx.moveTo(COURT_WIDTH / 2, innerY + 6);
    ctx.lineTo(COURT_WIDTH / 2, innerY + innerH - 6);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.strokeStyle = 'rgba(6, 182, 212, 0.65)';
    ctx.lineWidth = 2;
    ctx.strokeRect(innerX, innerY, innerW, innerH);

    const cornerLen = 14;
    ctx.strokeStyle = '#22D3EE';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(innerX, innerY + cornerLen);
    ctx.lineTo(innerX, innerY);
    ctx.lineTo(innerX + cornerLen, innerY);
    ctx.moveTo(innerX + innerW - cornerLen, innerY);
    ctx.lineTo(innerX + innerW, innerY);
    ctx.lineTo(innerX + innerW, innerY + cornerLen);
    ctx.moveTo(innerX, innerY + innerH - cornerLen);
    ctx.lineTo(innerX, innerY + innerH);
    ctx.lineTo(innerX + cornerLen, innerY + innerH);
    ctx.moveTo(innerX + innerW - cornerLen, innerY + innerH);
    ctx.lineTo(innerX + innerW, innerY + innerH);
    ctx.lineTo(innerX + innerW, innerY + innerH - cornerLen);
    ctx.stroke();

    if (world.p1.hasShield) {
      ctx.strokeStyle = '#06B6D4';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(innerX + 8, innerY + 8);
      ctx.lineTo(innerX + 8, innerY + innerH - 8);
      ctx.stroke();
    }
    if (world.p2.hasShield) {
      ctx.strokeStyle = '#06B6D4';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(innerX + innerW - 8, innerY + 8);
      ctx.lineTo(innerX + innerW - 8, innerY + innerH - 8);
      ctx.stroke();
    }

    for (const orb of world.orbs) {
      const meta = ORB_META[orb.type];
      const pulse = 1 + Math.sin(orb.pulsePhase) * 0.1;
      const r = orb.radius * pulse;

      ctx.save();
      ctx.beginPath();
      ctx.arc(orb.x, orb.y, r + 5, 0, Math.PI * 2);
      ctx.fillStyle = `${meta.color}22`;
      ctx.fill();

      ctx.beginPath();
      ctx.arc(orb.x, orb.y, r, 0, Math.PI * 2);
      ctx.fillStyle = '#1E293B';
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = meta.color;
      ctx.stroke();

      ctx.fillStyle = meta.color;
      ctx.font = '700 14px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(meta.symbol, orb.x, orb.y + 1);
      ctx.restore();
    }

    const drawPaddle = (
      paddle: WorldState['p1'],
      baseColor: string,
      glowColor: string,
      side: 'left' | 'right'
    ) => {
      const isSmashing = paddle.smashActiveTimer > 0;
      const lunge = isSmashing ? (side === 'left' ? 5 : -5) : 0;
      const px = paddle.x + lunge;

      ctx.save();
      if (isSmashing) {
        ctx.shadowColor = '#FACC15';
        ctx.shadowBlur = 18;
      } else if (paddle.hitFlash > 0) {
        ctx.shadowColor = glowColor;
        ctx.shadowBlur = 14 * paddle.hitFlash;
      }

      ctx.fillStyle = isSmashing ? '#FACC15' : paddle.hitFlash > 0.3 ? '#FFFFFF' : baseColor;
      ctx.beginPath();
      ctx.roundRect(px, paddle.y, paddle.width, paddle.height, 6);
      ctx.fill();

      ctx.fillStyle = 'rgba(255,255,255,0.28)';
      ctx.beginPath();
      ctx.roundRect(px + 3, paddle.y + 6, 3, Math.max(8, paddle.height - 12), 2);
      ctx.fill();

      const barX = side === 'left' ? paddle.x - 9 : paddle.x + paddle.width + 5;
      const barH = 38;
      const barY = paddle.y + paddle.height / 2 - barH / 2;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
      ctx.fillRect(barX, barY, 4, barH);
      const fillH = (paddle.smashCharge / 100) * barH;
      ctx.fillStyle = paddle.smashCharge >= 100 ? '#FACC15' : baseColor;
      ctx.fillRect(barX, barY + (barH - fillH), 4, fillH);
      ctx.restore();
    };

    drawPaddle(world.p1, '#EF4444', '#FCA5A5', 'left');
    drawPaddle(world.p2, '#3B82F6', '#93C5FD', 'right');

    drawGuardianPetArcade(ctx, world.p1.pet, 1);
    drawGuardianPetArcade(ctx, world.p2.pet, 2);

    ctx.restore();
  }

  // Pinball Overlay (morphs in smoothly)
  if (pinballT > 0.01) {
    drawPinballCabinetArcade(ctx, world, pinballT);
  }

  for (const ball of world.balls) {
    if (ball.heldByPet !== null) continue;
    const ballColor = ball.isTurbo ? '#F97316' : ball.isSmash ? '#FEF08A' : '#FACC15';

    for (let i = 0; i < ball.trail.length; i++) {
      const pt = ball.trail[i];
      const alpha = ((i + 1) / ball.trail.length) * (ball.isTurbo ? 0.5 : 0.35);
      const r = ball.radius * ((i + 1) / ball.trail.length) * (ball.isTurbo ? 1.0 : 0.85);
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, r, 0, Math.PI * 2);
      ctx.fillStyle = ball.isTurbo
        ? `rgba(249, 115, 22, ${alpha})`
        : `rgba(250, 204, 21, ${alpha})`;
      ctx.fill();
    }

    ctx.save();
    ctx.shadowColor = ballColor;
    ctx.shadowBlur = ball.isTurbo ? 22 : ball.isSmash ? 18 : 10;
    ctx.beginPath();
    ctx.arc(ball.x, ball.y, ball.radius, 0, Math.PI * 2);
    ctx.fillStyle = ballColor;
    ctx.fill();
    ctx.restore();

    ctx.beginPath();
    ctx.arc(ball.x - 2, ball.y - 2, ball.radius * 0.36, 0, Math.PI * 2);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
  }

  for (const p of world.particles) {
    const alpha = Math.max(0, p.life / p.maxLife);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = p.color;
    ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
  }
  ctx.globalAlpha = 1;

  for (const c of world.callouts) {
    const alpha = Math.min(1, (c.life / c.maxLife) * 1.4);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = '700 15px "Barlow Condensed", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = c.color;
    ctx.fillText(c.text, c.x, c.y);
    ctx.restore();
  }

  if (world.serveTimer > 0 && world.pinballPhase === 'NONE' && config.mode) {
    ctx.save();
    ctx.fillStyle = 'rgba(241, 245, 249, 0.85)';
    ctx.font = '600 13px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    const arrow = world.serveDirection > 0 ? '→' : '←';
    ctx.fillText(`SAQUE ${arrow}`, COURT_WIDTH / 2, COURT_HEIGHT / 2 - 24);
    ctx.restore();
  }
}

function drawTuiClassicCourt(
  ctx: CanvasRenderingContext2D,
  world: WorldState,
  config: GameConfig
): void {
  const COLS = 80;
  const ROWS = 24;
  const cellW = COURT_WIDTH / COLS;
  const cellH = COURT_HEIGHT / ROWS;

  ctx.fillStyle = '#070B12';
  ctx.fillRect(0, 0, COURT_WIDTH, COURT_HEIGHT);

  ctx.font = `700 ${Math.floor(cellH * 0.78)}px "JetBrains Mono", monospace`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const putChar = (row: number, col: number, ch: string, color: string) => {
    if (row < 0 || row >= ROWS || col < 0 || col >= COLS) return;
    ctx.fillStyle = color;
    ctx.fillText(ch, col * cellW + cellW / 2, row * cellH + cellH / 2 + 1);
  };

  const inPinball = world.pinballPhase !== 'NONE';
  const modeLabel = inPinball
    ? 'MODO PINBALL'
    : config.mode === 'CPU'
      ? 'CPU x JOGADOR'
      : config.mode === 'ONLINE_P2P'
        ? 'ONLINE P2P'
        : config.mode === 'SURVIVAL'
          ? `SOBREVIVENCIA (${world.stats.lives}V)`
          : '2 JOGADORES';
  const placar = ` J1 ${world.stats.score1}  |  ${modeLabel}  |  J2 ${world.stats.score2} `;
  const startCol = Math.max(0, Math.floor((COLS - placar.length) / 2));
  for (let i = 0; i < placar.length; i++) {
    putChar(0, startCol + i, placar[i], inPinball ? '#C084FC' : '#22C55E');
  }

  const toRow = (py: number) =>
    Math.max(
      2,
      Math.min(22, Math.round(2 + ((py - COURT_PADDING) / (COURT_HEIGHT - COURT_PADDING * 2)) * 20))
    );
  const toCol = (px: number) =>
    Math.max(
      1,
      Math.min(78, Math.round(1 + ((px - COURT_PADDING) / (COURT_WIDTH - COURT_PADDING * 2)) * 77))
    );

  const pinballT = inPinball ? easeOutCubic(world.pinballTransition) : 0;
  const borderCol = inPinball ? '#C084FC' : '#22D3EE';

  if (inPinball) {
    const leftCol = Math.round(lerp(0, toCol(PINBALL_LEFT_X), pinballT));
    const rightCol = Math.round(lerp(79, toCol(PINBALL_RIGHT_X), pinballT));
    const holeLCol = toCol(PINBALL_HOLE_LEFT_X);
    const holeRCol = toCol(PINBALL_HOLE_RIGHT_X);

    putChar(1, leftCol, '╔', borderCol);
    putChar(1, rightCol, '╗', borderCol);
    putChar(23, leftCol, '╚', borderCol);
    putChar(23, rightCol, '╝', borderCol);
    for (let c = leftCol + 1; c < rightCol; c++) {
      if (c < holeLCol || c > holeRCol || pinballT < 0.5) {
        putChar(1, c, '═', borderCol);
        putChar(23, c, '═', borderCol);
      } else {
        putChar(1, c, '.', '#3B82F6');
        putChar(23, c, '.', '#EF4444');
      }
    }
    for (let r = 2; r < 23; r++) {
      putChar(r, leftCol, '║', borderCol);
      putChar(r, rightCol, '║', borderCol);
    }

    // Horizontal center gravity line on row 12
    for (let c = leftCol + 1; c < rightCol; c += 2) {
      putChar(12, c, '-', '#C084FC');
      if (pinballT > 0.5 && c % 6 === 0) {
        putChar(11, c, '^', '#E9D5FF');
        putChar(13, c, 'v', '#E9D5FF');
      }
    }

    if (pinballT > 0.4) {
      for (const b of world.pinballBumpers) {
        const r = toRow(b.y);
        const c = toCol(b.x);
        putChar(r, c - 1, '(', b.color);
        putChar(r, c, b.hitFlash > 0.3 ? '#' : '*', b.hitFlash > 0.3 ? '#FFFFFF' : b.color);
        putChar(r, c + 1, ')', b.color);
      }

      const drawFlipperTui = (f: PinballFlipper, color: string) => {
        for (let i = 0; i <= 4; i++) {
          const frac = i / 4;
          const fx = f.pivotX + Math.cos(f.currentAngle) * f.length * frac;
          const fy = f.pivotY + Math.sin(f.currentAngle) * f.length * frac;
          putChar(toRow(fy), toCol(fx), i === 0 ? 'O' : '=', color);
        }
      };

      drawFlipperTui(world.flippers.p1Left, '#EF4444');
      drawFlipperTui(world.flippers.p1Right, '#EF4444');
      drawFlipperTui(world.flippers.p2Left, '#3B82F6');
      drawFlipperTui(world.flippers.p2Right, '#3B82F6');
    }
  } else {
    putChar(1, 0, '╔', borderCol);
    putChar(1, 79, '╗', borderCol);
    putChar(23, 0, '╚', borderCol);
    putChar(23, 79, '╝', borderCol);
    for (let c = 1; c < 79; c++) {
      putChar(1, c, '═', borderCol);
      putChar(23, c, '═', borderCol);
    }
    for (let r = 2; r < 23; r++) {
      putChar(r, 0, '║', borderCol);
      putChar(r, 79, '║', borderCol);
    }

    for (let r = 2; r <= 22; r += 2) {
      putChar(r, 40, ':', '#E879F9');
    }

    if (world.p1.hasShield) {
      for (let r = 2; r <= 22; r++) putChar(r, 1, '|', '#22D3EE');
    }
    if (world.p2.hasShield) {
      for (let r = 2; r <= 22; r++) putChar(r, 78, '|', '#22D3EE');
    }

    const p1Top = toRow(world.p1.y);
    const p1Bot = toRow(world.p1.y + world.p1.height);
    for (let r = p1Top; r <= p1Bot; r++) {
      putChar(
        r,
        3,
        world.p1.smashActiveTimer > 0 ? '█' : '#',
        world.p1.smashActiveTimer > 0 ? '#FACC15' : '#EF4444'
      );
    }

    const p2Top = toRow(world.p2.y);
    const p2Bot = toRow(world.p2.y + world.p2.height);
    for (let r = p2Top; r <= p2Bot; r++) {
      putChar(
        r,
        76,
        world.p2.smashActiveTimer > 0 ? '█' : '#',
        world.p2.smashActiveTimer > 0 ? '#FACC15' : '#3B82F6'
      );
    }

    if (world.p1.pet.active) {
      const r = toRow(world.p1.pet.y);
      const holding = world.p1.pet.holdingBallId !== null;
      putChar(r, 5, '(', '#F472B6');
      putChar(r, 6, holding ? 'O' : 'o', holding ? '#FACC15' : '#F472B6');
      putChar(r, 7, ')', '#F472B6');
    }
    if (world.p2.pet.active) {
      const r = toRow(world.p2.pet.y);
      const holding = world.p2.pet.holdingBallId !== null;
      putChar(r, 72, '(', '#F472B6');
      putChar(r, 73, holding ? 'O' : 'o', holding ? '#FACC15' : '#F472B6');
      putChar(r, 74, ')', '#F472B6');
    }

    for (const orb of world.orbs) {
      const meta = ORB_META[orb.type];
      const r = toRow(orb.y);
      const c = toCol(orb.x);
      putChar(r, c - 1, '[', meta.color);
      putChar(r, c, meta.tuiChar, meta.color);
      putChar(r, c + 1, ']', meta.color);
    }
  }

  for (const ball of world.balls) {
    if (ball.heldByPet !== null) continue;
    const r = toRow(ball.y);
    const c = toCol(ball.x);
    putChar(r, c, ball.isTurbo ? '@' : 'O', ball.isTurbo ? '#F97316' : '#FACC15');
  }
}

export function renderWorld(
  ctx: CanvasRenderingContext2D,
  world: WorldState,
  config: GameConfig,
  reduceMotion: boolean
): void {
  ctx.save();

  if (!reduceMotion && world.shakeTimer > 0) {
    const mag = world.shakeIntensity * (world.shakeTimer / 0.22);
    const dx = (Math.random() - 0.5) * mag * 2;
    const dy = (Math.random() - 0.5) * mag * 2;
    ctx.translate(dx, dy);
  }

  if (config.theme === 'TUI_CLASSIC') {
    drawTuiClassicCourt(ctx, world, config);
  } else {
    drawArcadeCourt(ctx, world, config);
  }

  ctx.restore();
}
