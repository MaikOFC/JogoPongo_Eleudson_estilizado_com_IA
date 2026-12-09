import { GameConfig, GuardianPet, PowerUpType, WorldState } from '../types/game';
import {
  COURT_HEIGHT,
  COURT_PADDING,
  COURT_WIDTH,
  PET_HOLD_DURATION,
} from './pongEngine';
import { renderTetrisDuel } from './tetrisRenderer';
import { renderPinballArenaLayer, renderPinballOverlay } from './pinballRenderer';
import { renderPacManDuel } from './pacmanRenderer';

const ORB_META: Record<PowerUpType, { color: string; symbol: string; tuiChar: string }> = {
  EXPAND_PADDLE: { color: '#10B981', symbol: '+', tuiChar: '+' },
  MULTI_BALL: { color: '#FACC15', symbol: '×2', tuiChar: '2' },
  SHIELD: { color: '#06B6D4', symbol: '◈', tuiChar: 'S' },
  TURBO_BALL: { color: '#F97316', symbol: '⚡', tuiChar: '!' },
  GUARDIAN_PET: { color: '#F472B6', symbol: 'P', tuiChar: 'P' },
  FROG_PET: { color: '#4ADE80', symbol: 'S', tuiChar: 'F' },
  WALL_PET: { color: '#EA580C', symbol: '🧱', tuiChar: 'B' },
  TETRIS_DUEL: { color: '#C084FC', symbol: '▦', tuiChar: 'T' },
  PINBALL_MODE: { color: '#FFFFFF', symbol: '●', tuiChar: 'B' },
  PACMAN_DUEL: { color: '#FACC15', symbol: 'C', tuiChar: 'C' },
};

function drawGuardianPetArcade(
  ctx: CanvasRenderingContext2D,
  pet: GuardianPet,
  side: 1 | 2
): void {
  if (!pet.active) return;

  const isHolding = pet.holdingBallId !== null;
  const isFrog = pet.kind === 'FROG';
  const dir = side === 1 ? 1 : -1;
  const accentColor = side === 1 ? '#FB7185' : '#60A5FA';
  const primaryColor = isFrog ? '#4ADE80' : '#F472B6';

  ctx.save();

  // Aim trajectory guide while holding the ball for 1.5s
  if (isHolding) {
    const aimAngle = Math.max(-0.62, Math.min(0.62, pet.aimOffsetY / 320));
    const lineLen = 135;
    ctx.strokeStyle = isFrog ? 'rgba(74, 222, 128, 0.55)' : 'rgba(244, 114, 182, 0.55)';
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

    // Countdown ring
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

  if (isFrog) {
    // Cute Green Frog Pet ("Sapinho")
    ctx.shadowColor = '#4ADE80';
    ctx.shadowBlur = isHolding ? 16 : 9;
    ctx.fillStyle = isHolding ? '#22C55E' : '#166534';
    ctx.strokeStyle = '#4ADE80';
    ctx.lineWidth = 2.5;

    ctx.beginPath();
    ctx.ellipse(pet.x, pet.y + 1, isHolding ? 16 : 14, isHolding ? 14 : 12, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Big frog eye bumps on top
    ctx.shadowBlur = 0;
    for (const ex of [pet.x - 7, pet.x + 7]) {
      ctx.fillStyle = '#4ADE80';
      ctx.beginPath();
      ctx.arc(ex, pet.y - 11, 5.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(ex, pet.y - 11, 3.6, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#0F172A';
      ctx.beginPath();
      ctx.arc(ex + dir * 1.1, pet.y - 11, 1.8, 0, Math.PI * 2);
      ctx.fill();
    }

    // Rosy frog cheeks
    ctx.fillStyle = 'rgba(251, 113, 133, 0.65)';
    ctx.beginPath();
    ctx.arc(pet.x - 9, pet.y + 2, 2.6, 0, Math.PI * 2);
    ctx.arc(pet.x + 9, pet.y + 2, 2.6, 0, Math.PI * 2);
    ctx.fill();

    if (isHolding) {
      ctx.fillStyle = '#FACC15';
      ctx.beginPath();
      ctx.arc(pet.x + dir * 3, pet.y + 3, 5, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.strokeStyle = '#ECFDF5';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(pet.x, pet.y + 2, 6, 0.12 * Math.PI, 0.88 * Math.PI);
      ctx.stroke();
    }

    ctx.restore();
    return;
  }

  // Classic Pink Pet body
  ctx.shadowColor = primaryColor;
  ctx.shadowBlur = isHolding ? 16 : 8;
  ctx.fillStyle = isHolding ? primaryColor : '#1E293B';
  ctx.strokeStyle = primaryColor;
  ctx.lineWidth = 2.5;

  ctx.beginPath();
  ctx.arc(pet.x, pet.y, isHolding ? 16 : 14, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Little ears
  ctx.fillStyle = primaryColor;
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

  // Eyes / mouth
  ctx.shadowBlur = 0;
  ctx.fillStyle = isHolding ? '#0F172A' : accentColor;
  ctx.beginPath();
  ctx.arc(pet.x + dir * 4, pet.y - 4, 2.5, 0, Math.PI * 2);
  ctx.fill();

  if (isHolding) {
    // Glowing swallowed ball core inside mouth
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

function getPerimeterPoint(
  t: number,
  startSide: 1 | 2,
  branch: -1 | 1
): { x: number; y: number } {
  const x0 = COURT_PADDING;
  const x1 = COURT_WIDTH - COURT_PADDING;
  const y0 = COURT_PADDING;
  const y1 = COURT_HEIGHT - COURT_PADDING;
  const midY = COURT_HEIGHT / 2;
  const halfH = midY - y0;
  const w = x1 - x0;
  const total = halfH + w + halfH;
  const d = Math.max(0, Math.min(1, t)) * total;

  const sx = startSide === 1 ? x0 : x1;
  const ex = startSide === 1 ? x1 : x0;

  if (d <= halfH) {
    return { x: sx, y: midY + branch * d };
  }
  if (d <= halfH + w) {
    const u = (d - halfH) / w;
    return {
      x: sx + (ex - sx) * u,
      y: branch === -1 ? y0 : y1,
    };
  }
  const rem = d - halfH - w;
  return {
    x: ex,
    y: (branch === -1 ? y0 : y1) - branch * rem,
  };
}

function drawPerimeterFires(
  ctx: CanvasRenderingContext2D,
  world: WorldState
): void {
  if (world.perimeterFires.length === 0) return;

  for (const fx of world.perimeterFires) {
    const travelT = Math.min(1, fx.progress / 0.74);
    const fadeAlpha = fx.progress > 0.74 ? Math.max(0, 1 - (fx.progress - 0.74) / 0.26) : 1;

    ctx.save();
    for (const branch of [-1, 1] as const) {
      // Draw trailing flame embers along the border
      const segments = 14;
      for (let i = segments; i >= 0; i--) {
        const sampleT = travelT - i * 0.016;
        if (sampleT < 0) continue;
        const pt = getPerimeterPoint(sampleT, fx.startSide, branch);
        const ratio = 1 - i / (segments + 1);
        const r = (3.5 + ratio * 7.5) * (0.7 + 0.3 * fadeAlpha);
        ctx.globalAlpha = fadeAlpha * (0.22 + ratio * 0.72);
        ctx.fillStyle =
          i === 0 ? '#FEF08A' : i < 4 ? '#FB923C' : i < 9 ? '#F97316' : '#DC2626';
        ctx.shadowColor = '#F97316';
        ctx.shadowBlur = i < 3 ? 14 : 6;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, r, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Meeting impact burst on opposite border
    if (fx.progress >= 0.72) {
      const burstT = (fx.progress - 0.72) / 0.28;
      const meetX = fx.startSide === 1 ? COURT_WIDTH - COURT_PADDING : COURT_PADDING;
      const meetY = COURT_HEIGHT / 2;
      ctx.globalAlpha = Math.max(0, 1 - burstT);
      ctx.strokeStyle = '#FACC15';
      ctx.shadowColor = '#F97316';
      ctx.shadowBlur = 18;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(meetX, meetY, 10 + burstT * 38, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }
}

function drawShieldPopups(
  ctx: CanvasRenderingContext2D,
  world: WorldState
): void {
  if (world.shieldPopups.length === 0) return;

  for (const sp of world.shieldPopups) {
    // Discreet, low-opacity shield rising gently so it never pollutes vision
    const alpha = Math.sin(sp.progress * Math.PI) * 0.34;
    if (alpha <= 0.01) continue;
    const cy = sp.y - sp.progress * 54;
    const scale = 0.85 + sp.progress * 0.25;

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(sp.x, cy);
    ctx.scale(scale, scale);

    ctx.strokeStyle = '#22D3EE';
    ctx.fillStyle = 'rgba(6, 182, 212, 0.22)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(0, -18);
    ctx.lineTo(15, -12);
    ctx.lineTo(14, 3);
    ctx.quadraticCurveTo(10, 16, 0, 21);
    ctx.quadraticCurveTo(-10, 16, -14, 3);
    ctx.lineTo(-15, -12);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
}

function drawLilyPads(
  ctx: CanvasRenderingContext2D,
  world: WorldState
): void {
  for (const pad of world.lilyPads) {
    const fade = pad.ttl < 1.5 ? Math.max(0.25, pad.ttl / 1.5) : 1;
    const r = pad.radius * (1 + pad.hitFlash * 0.14);

    ctx.save();
    ctx.globalAlpha = fade;
    ctx.translate(pad.x, pad.y);

    // Subtle water ripple
    ctx.strokeStyle = pad.hitFlash > 0.2 ? 'rgba(56, 189, 248, 0.7)' : 'rgba(56, 189, 248, 0.25)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, r + 5 + pad.hitFlash * 4, 0, Math.PI * 2);
    ctx.stroke();

    // Lily pad leaf with classic V-notch
    ctx.rotate(pad.angle);
    ctx.fillStyle = pad.hitFlash > 0.3 ? '#86EFAC' : '#16A34A';
    ctx.strokeStyle = '#4ADE80';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, r, 0.24, Math.PI * 2 - 0.24);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Leaf veins
    ctx.strokeStyle = 'rgba(187, 247, 208, 0.35)';
    ctx.lineWidth = 1.2;
    for (let i = 1; i <= 5; i++) {
      const a = (i * Math.PI * 2) / 6;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(a) * (r * 0.78), Math.sin(a) * (r * 0.78));
      ctx.stroke();
    }

    // Tiny pink lotus flower dot on top
    ctx.fillStyle = '#F472B6';
    ctx.beginPath();
    ctx.arc(-3, -3, 4.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FEF08A';
    ctx.beginPath();
    ctx.arc(-3, -3, 1.8, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }
}

function drawBrickWallBarriers(
  ctx: CanvasRenderingContext2D,
  world: WorldState
): void {
  for (const wall of world.wallBarriers) {
    const blinkFade = wall.timer < 1.2 ? 0.55 + Math.abs(Math.sin(wall.timer * 14)) * 0.45 : 1;

    ctx.save();
    ctx.globalAlpha = blinkFade;

    // Warm mortar base slab with subtle impact flash
    ctx.shadowColor = wall.hitFlash > 0.2 ? '#FEF08A' : '#EA580C';
    ctx.shadowBlur = wall.hitFlash > 0.2 ? 18 : 8;
    ctx.fillStyle = wall.hitFlash > 0.35 ? '#E2E8F0' : '#94A3B8';
    ctx.beginPath();
    ctx.roundRect(wall.x, wall.y, wall.width, wall.height, 3);
    ctx.fill();
    ctx.shadowBlur = 0;

    // Clip to wall slab and render staggered terracotta brick courses
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(wall.x, wall.y, wall.width, wall.height, 3);
    ctx.clip();

    const mortar = 2;
    const brickH = 10;
    const courses = Math.ceil(wall.height / (brickH + mortar));

    for (let row = 0; row < courses; row++) {
      const by = wall.y + row * (brickH + mortar);
      const staggered = row % 2 === 1;
      const toneA = wall.hitFlash > 0.35 ? '#FCA5A5' : '#DC2626';
      const toneB = wall.hitFlash > 0.35 ? '#FDBA74' : '#B91C1C';
      const toneC = wall.hitFlash > 0.35 ? '#FDBA74' : '#C2410C';

      if (!staggered) {
        // Full brick spanning width with mortar inset
        const bx = wall.x + 1;
        const bw = wall.width - 2;
        ctx.fillStyle = row % 4 === 0 ? toneA : toneC;
        ctx.fillRect(bx, by + 1, bw, brickH);
        // Top clay highlight & bottom shade
        ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
        ctx.fillRect(bx, by + 1, bw, 2);
        ctx.fillStyle = 'rgba(69, 10, 10, 0.35)';
        ctx.fillRect(bx, by + brickH - 1, bw, 2);
      } else {
        // Two half-bricks separated by a vertical mortar joint
        const halfW = (wall.width - 4) / 2;
        const leftBx = wall.x + 1;
        const rightBx = wall.x + 1 + halfW + 2;

        ctx.fillStyle = toneB;
        ctx.fillRect(leftBx, by + 1, halfW, brickH);
        ctx.fillStyle = toneA;
        ctx.fillRect(rightBx, by + 1, halfW, brickH);

        ctx.fillStyle = 'rgba(255, 255, 255, 0.2)';
        ctx.fillRect(leftBx, by + 1, halfW, 2);
        ctx.fillRect(rightBx, by + 1, halfW, 2);
        ctx.fillStyle = 'rgba(69, 10, 10, 0.35)';
        ctx.fillRect(leftBx, by + brickH - 1, halfW, 2);
        ctx.fillRect(rightBx, by + brickH - 1, halfW, 2);
      }
    }
    ctx.restore();

    // Crisp outer border frame
    ctx.strokeStyle = wall.hitFlash > 0.2 ? '#FEF08A' : '#FB923C';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.roundRect(wall.x, wall.y, wall.width, wall.height, 3);
    ctx.stroke();

    // 7s remaining bar along outer edge
    const ratio = Math.max(0, Math.min(1, wall.timer / wall.duration));
    const barX = wall.side === 1 ? wall.x - 5 : wall.x + wall.width + 2;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.8)';
    ctx.fillRect(barX, wall.y + 4, 3, wall.height - 8);
    ctx.fillStyle = '#FB923C';
    const fillH = (wall.height - 8) * ratio;
    ctx.fillRect(barX, wall.y + 4 + ((wall.height - 8) - fillH), 3, fillH);

    ctx.restore();
  }
}

function drawArcadeCourt(
  ctx: CanvasRenderingContext2D,
  world: WorldState,
  config: GameConfig,
  reduceMotion: boolean
): void {
  ctx.fillStyle = '#090E1A';
  ctx.fillRect(0, 0, COURT_WIDTH, COURT_HEIGHT);

  const innerX = COURT_PADDING;
  const innerY = COURT_PADDING;
  const innerW = COURT_WIDTH - COURT_PADDING * 2;
  const innerH = COURT_HEIGHT - COURT_PADDING * 2;

  ctx.fillStyle = world.pinball ? '#070B14' : '#0F172A';
  ctx.fillRect(innerX, innerY, innerW, innerH);

  if (!world.pinball) {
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
  } else {
    renderPinballArenaLayer(ctx, world.pinball, reduceMotion);
  }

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

    if (orb.type === 'PINBALL_MODE') {
      // Unmistakable shiny white pinball sphere ("bolinha branca") centered cleanly inside orb
      const ballR = r * 0.52;
      const grad = ctx.createRadialGradient(
        orb.x - ballR * 0.3,
        orb.y - ballR * 0.3,
        ballR * 0.14,
        orb.x,
        orb.y,
        ballR
      );
      grad.addColorStop(0, '#FFFFFF');
      grad.addColorStop(0.65, '#E2E8F0');
      grad.addColorStop(1, '#94A3B8');
      ctx.shadowColor = '#FFFFFF';
      ctx.shadowBlur = 8;
      ctx.beginPath();
      ctx.arc(orb.x, orb.y, ballR, 0, Math.PI * 2);
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.shadowBlur = 0;

      ctx.beginPath();
      ctx.arc(orb.x - ballR * 0.3, orb.y - ballR * 0.3, ballR * 0.25, 0, Math.PI * 2);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
    } else if (orb.type === 'PACMAN_DUEL') {
      // Classic yellow Pac-Man icon + pellet inside orb
      ctx.fillStyle = '#FACC15';
      ctx.beginPath();
      ctx.moveTo(orb.x - 1, orb.y);
      ctx.arc(orb.x - 1, orb.y, r * 0.56, 0.42, Math.PI * 2 - 0.42);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#FDE68A';
      ctx.beginPath();
      ctx.arc(orb.x + r * 0.48, orb.y, 2.2, 0, Math.PI * 2);
      ctx.fill();
    } else if (orb.type === 'FROG_PET') {
      // Cute frog face inside orb
      ctx.fillStyle = '#4ADE80';
      ctx.beginPath();
      ctx.arc(orb.x, orb.y + 1, r * 0.48, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(orb.x - 5, orb.y - 6, 3.3, 0, Math.PI * 2);
      ctx.arc(orb.x + 5, orb.y - 6, 3.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#0F172A';
      ctx.beginPath();
      ctx.arc(orb.x - 5, orb.y - 6, 1.4, 0, Math.PI * 2);
      ctx.arc(orb.x + 5, orb.y - 6, 1.4, 0, Math.PI * 2);
      ctx.fill();
    } else if (orb.type === 'WALL_PET') {
      // Stylized single 3D red clay brick ("um tijolo") inside orb
      ctx.save();
      ctx.translate(orb.x, orb.y + 1);
      ctx.rotate(-0.18);

      // Top face (lighter clay)
      ctx.fillStyle = '#F87171';
      ctx.beginPath();
      ctx.moveTo(-9, -2);
      ctx.lineTo(-5, -6);
      ctx.lineTo(9, -6);
      ctx.lineTo(5, -2);
      ctx.closePath();
      ctx.fill();

      // Front face (terracotta brick red)
      ctx.fillStyle = '#DC2626';
      ctx.fillRect(-9, -2, 14, 7);

      // Right shaded end face
      ctx.fillStyle = '#991B1B';
      ctx.beginPath();
      ctx.moveTo(5, -2);
      ctx.lineTo(9, -6);
      ctx.lineTo(9, 1);
      ctx.lineTo(5, 5);
      ctx.closePath();
      ctx.fill();

      // Three classic circular core holes along the top of the brick
      ctx.fillStyle = '#7F1D1D';
      for (const hx of [-4, 0, 4]) {
        ctx.beginPath();
        ctx.ellipse(hx + 1.5, -4, 1.3, 0.75, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      // Crisp specular front highlight edge
      ctx.strokeStyle = '#FCA5A5';
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.moveTo(-9, -2);
      ctx.lineTo(5, -2);
      ctx.stroke();
      ctx.restore();
    } else if (orb.type === 'TETRIS_DUEL') {
      // Draw miniature T-tetromino icon inside orb
      const b = 5;
      const ox = orb.x - b * 1.5;
      const oy = orb.y - b;
      ctx.fillStyle = meta.color;
      ctx.fillRect(ox + b, oy, b - 1, b - 1);
      ctx.fillRect(ox, oy + b, b - 1, b - 1);
      ctx.fillRect(ox + b, oy + b, b - 1, b - 1);
      ctx.fillRect(ox + b * 2, oy + b, b - 1, b - 1);
    } else {
      ctx.fillStyle = meta.color;
      ctx.font = '700 14px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(meta.symbol, orb.x, orb.y + 1);
    }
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

  drawLilyPads(ctx, world);
  drawBrickWallBarriers(ctx, world);

  if (!world.pinball) {
    drawPaddle(world.p1, '#EF4444', '#FCA5A5', 'left');
    drawPaddle(world.p2, '#3B82F6', '#93C5FD', 'right');

    // Guardian Pets
    drawGuardianPetArcade(ctx, world.p1.pet, 1);
    drawGuardianPetArcade(ctx, world.p2.pet, 2);
  }

  // Subtle transparent rising Shield animation & Perimeter Fire effect
  drawShieldPopups(ctx, world);
  drawPerimeterFires(ctx, world);

  // Balls & Trails
  for (const ball of world.balls) {
    if (ball.heldByPet !== null) continue;

    if (world.pinball) {
      // Glossy black steel pinball ("bolinha preta") with crisp metallic rim
      for (let i = 0; i < ball.trail.length; i++) {
        const pt = ball.trail[i];
        const alpha = ((i + 1) / ball.trail.length) * 0.28;
        const r = ball.radius * ((i + 1) / ball.trail.length) * 0.85;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(148, 163, 184, ${alpha})`;
        ctx.fill();
      }

      ctx.save();
      ctx.shadowColor = 'rgba(226, 232, 240, 0.55)';
      ctx.shadowBlur = 10;
      const pinGrad = ctx.createRadialGradient(
        ball.x - ball.radius * 0.3,
        ball.y - ball.radius * 0.3,
        1,
        ball.x,
        ball.y,
        ball.radius
      );
      pinGrad.addColorStop(0, '#334155');
      pinGrad.addColorStop(0.55, '#090D16');
      pinGrad.addColorStop(1, '#020617');

      ctx.beginPath();
      ctx.arc(ball.x, ball.y, ball.radius, 0, Math.PI * 2);
      ctx.fillStyle = pinGrad;
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.lineWidth = 1.8;
      ctx.strokeStyle = '#CBD5E1';
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(ball.x - 2.6, ball.y - 2.6, ball.radius * 0.32, 0, Math.PI * 2);
      ctx.fillStyle = '#F8FAFC';
      ctx.fill();
      ctx.restore();
      continue;
    }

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

  if (world.serveTimer > 0 && config.mode) {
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

  const modeLabel =
    config.mode === 'CPU'
      ? 'CPU x JOGADOR'
      : config.mode === 'ONLINE_P2P'
        ? 'ONLINE P2P'
        : config.mode === 'SURVIVAL'
          ? `SOBREVIVENCIA (${world.stats.lives}V)`
          : '2 JOGADORES';
  const placar = ` J1 ${world.stats.score1}  |  ${modeLabel}  |  J2 ${world.stats.score2} `;
  const startCol = Math.max(0, Math.floor((COLS - placar.length) / 2));
  for (let i = 0; i < placar.length; i++) {
    putChar(0, startCol + i, placar[i], '#22C55E');
  }

  const cyan = '#22D3EE';
  putChar(1, 0, '╔', cyan);
  putChar(1, 79, '╗', cyan);
  putChar(23, 0, '╚', cyan);
  putChar(23, 79, '╝', cyan);
  for (let c = 1; c < 79; c++) {
    putChar(1, c, '═', cyan);
    putChar(23, c, '═', cyan);
  }
  for (let r = 2; r < 23; r++) {
    putChar(r, 0, '║', cyan);
    putChar(r, 79, '║', cyan);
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

  if (!world.pinball) {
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

    // Brick Wall Barriers in TUI
    for (const wall of world.wallBarriers) {
      const topR = toRow(wall.y);
      const botR = toRow(wall.y + wall.height);
      const col = wall.side === 1 ? 2 : 77;
      for (let r = topR; r <= botR; r++) {
        putChar(r, col, '▓', '#EA580C');
      }
    }

    // Lily Pads in TUI
    for (const pad of world.lilyPads) {
      const r = toRow(pad.y);
      const c = toCol(pad.x);
      putChar(r, c - 1, '(', '#4ADE80');
      putChar(r, c, 'v', '#4ADE80');
      putChar(r, c + 1, ')', '#4ADE80');
    }

    // Guardian Pets in TUI
    if (world.p1.pet.active) {
      const r = toRow(world.p1.pet.y);
      const holding = world.p1.pet.holdingBallId !== null;
      const c = world.p1.pet.kind === 'FROG' ? '#4ADE80' : '#F472B6';
      putChar(r, 5, '(', c);
      putChar(r, 6, holding ? 'O' : world.p1.pet.kind === 'FROG' ? 'F' : 'o', holding ? '#FACC15' : c);
      putChar(r, 7, ')', c);
    }
    if (world.p2.pet.active) {
      const r = toRow(world.p2.pet.y);
      const holding = world.p2.pet.holdingBallId !== null;
      const c = world.p2.pet.kind === 'FROG' ? '#4ADE80' : '#F472B6';
      putChar(r, 72, '(', c);
      putChar(r, 73, holding ? 'O' : world.p2.pet.kind === 'FROG' ? 'F' : 'o', holding ? '#FACC15' : c);
      putChar(r, 74, ')', c);
    }
  }

  for (const orb of world.orbs) {
    const meta = ORB_META[orb.type];
    const r = toRow(orb.y);
    const c = toCol(orb.x);
    putChar(r, c - 1, '[', meta.color);
    putChar(r, c, meta.tuiChar, meta.color);
    putChar(r, c + 1, ']', meta.color);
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
    drawArcadeCourt(ctx, world, config, reduceMotion);
  }

  if (world.pinball) {
    renderPinballOverlay(ctx, world.pinball, config, reduceMotion);
  }

  if (world.tetris) {
    renderTetrisDuel(ctx, world.tetris, config, reduceMotion);
  }

  if (world.pacman) {
    renderPacManDuel(ctx, world.pacman, config, reduceMotion);
  }

  ctx.restore();
}
