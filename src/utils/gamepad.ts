import { GameMode, GamepadMode, GamepadStatus } from '../types/game';

const AXIS_DEADZONE = 0.2;

export interface GamepadPollResult {
  p1Up: boolean;
  p1Down: boolean;
  p1Smash: boolean;
  p2Up: boolean;
  p2Down: boolean;
  p2Smash: boolean;
  status: GamepadStatus;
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
  prevSmashHeld: { p1: boolean; p2: boolean },
  isGuestOnline = false
): GamepadPollResult {
  const pads = getConnectedGamepads();
  const names = pads.map((p) => p.id.replace(/\s*\(.*?\)\s*/g, '').trim() || `Controle ${p.index + 1}`);
  const effectiveMode = resolveEffectiveGamepadMode(pads.length, preferredMode, gameMode);

  let p1Up = false;
  let p1Down = false;
  let p1SmashRaw = false;
  let p2Up = false;
  let p2Down = false;
  let p2SmashRaw = false;

  if (pads.length > 0) {
    const pad1 = pads[0];

    if (effectiveMode === 'SPLIT_1P_2P') {
      // Left half of Pad 0 -> P1 (Left Stick Y or D-Pad + LB/LT/L3)
      const leftAxisY = pad1.axes[1] ?? 0;
      p1Up = leftAxisY < -AXIS_DEADZONE || isPressed(pad1.buttons[12]);
      p1Down = leftAxisY > AXIS_DEADZONE || isPressed(pad1.buttons[13]);
      p1SmashRaw =
        isPressed(pad1.buttons[4]) || // LB
        isPressed(pad1.buttons[6]) || // LT
        isPressed(pad1.buttons[10]); // L3

      // Right half of Pad 0 -> P2 (Right Stick Y or Y/A face buttons + RB/RT/B/X/R3)
      const rightAxisY = pad1.axes[3] ?? 0;
      p2Up = rightAxisY < -AXIS_DEADZONE || isPressed(pad1.buttons[3]); // Y / Triangle
      p2Down = rightAxisY > AXIS_DEADZONE || isPressed(pad1.buttons[0]); // A / Cross
      p2SmashRaw =
        isPressed(pad1.buttons[5]) || // RB
        isPressed(pad1.buttons[7]) || // RT
        isPressed(pad1.buttons[1]) || // B / Circle
        isPressed(pad1.buttons[2]) || // X / Square
        isPressed(pad1.buttons[11]); // R3
    } else {
      // Pad 0 controls local player (or P2 if Guest in Online mode)
      const axisY1 = pad1.axes[1] ?? 0;
      const up1 = axisY1 < -AXIS_DEADZONE || isPressed(pad1.buttons[12]);
      const down1 = axisY1 > AXIS_DEADZONE || isPressed(pad1.buttons[13]);
      const smash1 =
        isPressed(pad1.buttons[0]) || // A
        isPressed(pad1.buttons[2]) || // X
        isPressed(pad1.buttons[4]) || // LB
        isPressed(pad1.buttons[5]) || // RB
        isPressed(pad1.buttons[6]) || // LT
        isPressed(pad1.buttons[7]); // RT

      if (isGuestOnline) {
        p2Up = up1;
        p2Down = down1;
        p2SmashRaw = smash1;
      } else {
        p1Up = up1;
        p1Down = down1;
        p1SmashRaw = smash1;
      }

      // Pad 1 -> P2 when Dual Controllers active
      if (effectiveMode === 'DUAL_CONTROLLERS' && pads[1]) {
        const pad2 = pads[1];
        const axisY2 = pad2.axes[1] ?? 0;
        p2Up = axisY2 < -AXIS_DEADZONE || isPressed(pad2.buttons[12]);
        p2Down = axisY2 > AXIS_DEADZONE || isPressed(pad2.buttons[13]);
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

  // Edge-trigger Smash so holding a trigger fires once per press
  const p1Smash = p1SmashRaw && !prevSmashHeld.p1;
  const p2Smash = p2SmashRaw && !prevSmashHeld.p2;
  prevSmashHeld.p1 = p1SmashRaw;
  prevSmashHeld.p2 = p2SmashRaw;

  return {
    p1Up,
    p1Down,
    p1Smash,
    p2Up,
    p2Down,
    p2Smash,
    status: {
      count: pads.length,
      names,
      effectiveMode,
    },
  };
}
