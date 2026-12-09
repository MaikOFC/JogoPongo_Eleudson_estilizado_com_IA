import { GameMode, GamepadMode, GamepadStatus } from '../types/game';

const AXIS_DEADZONE = 0.2;

export interface GamepadPollResult {
  p1Up: boolean;
  p1Down: boolean;
  p1Left: boolean;
  p1Right: boolean;
  p1Smash: boolean;
  p1Rotate: boolean;
  p2Up: boolean;
  p2Down: boolean;
  p2Left: boolean;
  p2Right: boolean;
  p2Smash: boolean;
  p2Rotate: boolean;
  status: GamepadStatus;
}

export interface GamepadPrevEdgeState {
  p1: boolean;
  p2: boolean;
  p1Rot?: boolean;
  p2Rot?: boolean;
}

export function getConnectedGamepads(): Gamepad[] {
  if (typeof navigator === 'undefined' || !navigator.getGamepads) return [];
  const raw = navigator.getGamepads();
  const list: Gamepad[] = [];
  for (let i = 0; i < raw.length; i++) {
    const gp = raw[i];
    if (gp && gp.connected) {
      list.push(gp);
    }
  }
  return list;
}

function isPressed(btn: GamepadButton | undefined): boolean {
  return Boolean(btn && (btn.pressed || btn.value > 0.45));
}

export function resolveEffectiveGamepadMode(
  connectedCount: number,
  preferredMode: GamepadMode,
  gameMode: GameMode
): GamepadStatus['effectiveMode'] {
  if (connectedCount === 0) return 'NONE';
  if (gameMode !== 'LOCAL_2P') {
    return 'SINGLE_P1';
  }
  if (preferredMode === 'SPLIT_1P_2P') {
    return 'SPLIT_1P_2P';
  }
  if (preferredMode === 'DUAL_CONTROLLERS') {
    return connectedCount >= 2 ? 'DUAL_CONTROLLERS' : 'SINGLE_P1';
  }
  // AUTO
  return connectedCount >= 2 ? 'DUAL_CONTROLLERS' : 'SPLIT_1P_2P';
}

export function pollGamepadInput(
  preferredMode: GamepadMode,
  gameMode: GameMode,
  prevSmashHeld: GamepadPrevEdgeState,
  isGuestOnline = false
): GamepadPollResult {
  const pads = getConnectedGamepads();
  const names = pads.map(
    (p) => p.id.replace(/\s*\(.*?\)\s*/g, '').trim() || `Controle ${p.index + 1}`
  );
  const effectiveMode = resolveEffectiveGamepadMode(pads.length, preferredMode, gameMode);

  let p1Up = false;
  let p1Down = false;
  let p1Left = false;
  let p1Right = false;
  let p1SmashRaw = false;
  let p1RotateRaw = false;
  let p2Up = false;
  let p2Down = false;
  let p2Left = false;
  let p2Right = false;
  let p2SmashRaw = false;
  let p2RotateRaw = false;

  if (pads.length > 0) {
    const pad1 = pads[0];

    if (effectiveMode === 'SPLIT_1P_2P') {
      // Left half of Pad 0 -> P1 (Left Stick or D-Pad + LB/LT/L3)
      const leftAxisX = pad1.axes[0] ?? 0;
      const leftAxisY = pad1.axes[1] ?? 0;
      p1Left = leftAxisX < -AXIS_DEADZONE || isPressed(pad1.buttons[14]);
      p1Right = leftAxisX > AXIS_DEADZONE || isPressed(pad1.buttons[15]);
      p1Up = leftAxisY < -AXIS_DEADZONE || isPressed(pad1.buttons[12]);
      p1Down = leftAxisY > AXIS_DEADZONE || isPressed(pad1.buttons[13]);
      p1RotateRaw = p1Up;
      p1SmashRaw =
        isPressed(pad1.buttons[4]) || // LB
        isPressed(pad1.buttons[6]) || // LT
        isPressed(pad1.buttons[10]); // L3

      // Right half of Pad 0 -> P2 (Right Stick or X/Y/B/A face buttons + RB/RT/R3)
      const rightAxisX = pad1.axes[2] ?? 0;
      const rightAxisY = pad1.axes[3] ?? 0;
      p2Left = rightAxisX < -AXIS_DEADZONE || isPressed(pad1.buttons[2]); // X / Square
      p2Right = rightAxisX > AXIS_DEADZONE || isPressed(pad1.buttons[1]); // B / Circle
      p2Up = rightAxisY < -AXIS_DEADZONE || isPressed(pad1.buttons[3]); // Y / Triangle
      p2Down = rightAxisY > AXIS_DEADZONE || isPressed(pad1.buttons[0]); // A / Cross
      p2RotateRaw = p2Up;
      p2SmashRaw =
        isPressed(pad1.buttons[5]) || // RB
        isPressed(pad1.buttons[7]) || // RT
        isPressed(pad1.buttons[11]); // R3
    } else {
      // Pad 0 controls local player (or P2 if Guest in Online mode)
      const axisX1 = pad1.axes[0] ?? 0;
      const axisY1 = pad1.axes[1] ?? 0;
      const left1 = axisX1 < -AXIS_DEADZONE || isPressed(pad1.buttons[14]);
      const right1 = axisX1 > AXIS_DEADZONE || isPressed(pad1.buttons[15]);
      const up1 = axisY1 < -AXIS_DEADZONE || isPressed(pad1.buttons[12]);
      const down1 = axisY1 > AXIS_DEADZONE || isPressed(pad1.buttons[13]);
      const rot1 = up1 || isPressed(pad1.buttons[3]) || isPressed(pad1.buttons[1]);
      const smash1 =
        isPressed(pad1.buttons[0]) || // A
        isPressed(pad1.buttons[2]) || // X
        isPressed(pad1.buttons[4]) || // LB
        isPressed(pad1.buttons[5]) || // RB
        isPressed(pad1.buttons[6]) || // LT
        isPressed(pad1.buttons[7]); // RT

      if (isGuestOnline) {
        p2Left = left1;
        p2Right = right1;
        p2Up = up1;
        p2Down = down1;
        p2RotateRaw = rot1;
        p2SmashRaw = smash1;
      } else {
        p1Left = left1;
        p1Right = right1;
        p1Up = up1;
        p1Down = down1;
        p1RotateRaw = rot1;
        p1SmashRaw = smash1;
      }

      // Pad 1 -> P2 when Dual Controllers active
      if (effectiveMode === 'DUAL_CONTROLLERS' && pads[1]) {
        const pad2 = pads[1];
        const axisX2 = pad2.axes[0] ?? 0;
        const axisY2 = pad2.axes[1] ?? 0;
        p2Left = axisX2 < -AXIS_DEADZONE || isPressed(pad2.buttons[14]);
        p2Right = axisX2 > AXIS_DEADZONE || isPressed(pad2.buttons[15]);
        p2Up = axisY2 < -AXIS_DEADZONE || isPressed(pad2.buttons[12]);
        p2Down = axisY2 > AXIS_DEADZONE || isPressed(pad2.buttons[13]);
        p2RotateRaw = p2Up || isPressed(pad2.buttons[3]) || isPressed(pad2.buttons[1]);
        p2SmashRaw =
          isPressed(pad2.buttons[0]) ||
          isPressed(pad2.buttons[2]) ||
          isPressed(pad2.buttons[4]) ||
          isPressed(pad2.buttons[5]) ||
          isPressed(pad2.buttons[6]) ||
          isPressed(pad2.buttons[7]);
      }
    }
  }

  // Edge-trigger Smash & Rotate so holding a button fires once per press
  const p1Smash = p1SmashRaw && !prevSmashHeld.p1;
  const p2Smash = p2SmashRaw && !prevSmashHeld.p2;
  const p1Rotate = p1RotateRaw && !prevSmashHeld.p1Rot;
  const p2Rotate = p2RotateRaw && !prevSmashHeld.p2Rot;
  prevSmashHeld.p1 = p1SmashRaw;
  prevSmashHeld.p2 = p2SmashRaw;
  prevSmashHeld.p1Rot = p1RotateRaw;
  prevSmashHeld.p2Rot = p2RotateRaw;

  return {
    p1Up,
    p1Down,
    p1Left,
    p1Right,
    p1Smash,
    p1Rotate,
    p2Up,
    p2Down,
    p2Left,
    p2Right,
    p2Smash,
    p2Rotate,
    status: {
      count: pads.length,
      names,
      effectiveMode,
    },
  };
}
