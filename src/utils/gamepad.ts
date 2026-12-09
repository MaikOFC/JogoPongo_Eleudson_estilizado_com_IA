import { GameMode, GamepadMode, GamepadStatus } from '../types/game';

const AXIS_DEADZONE = 0.2;

export interface GamepadPollResult {
  p1Up: boolean;
  p1Down: boolean;
  p1Smash: boolean;
  p1FlipLeft: boolean;
  p1FlipRight: boolean;
  p2Up: boolean;
  p2Down: boolean;
  p2Smash: boolean;
  p2FlipLeft: boolean;
  p2FlipRight: boolean;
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
  return Boolean(btn && (btn.pressed || btn.value > 0.35));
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
  return connectedCount >= 2 ? 'DUAL_CONTROLLERS' : 'SPLIT_1P_2P';
}

export function pollGamepadInput(
  preferredMode: GamepadMode,
  gameMode: GameMode,
  prevSmashHeld: { p1: boolean; p2: boolean },
  isGuestOnline = false
): GamepadPollResult {
  const pads = getConnectedGamepads();
  const names = pads.map(
    (p) => p.id.replace(/\s*\(.*?\)\s*/g, '').trim() || `Controle ${p.index + 1}`
  );
  const effectiveMode = resolveEffectiveGamepadMode(pads.length, preferredMode, gameMode);

  let p1Up = false;
  let p1Down = false;
  let p1SmashRaw = false;
  let p1FlipLeft = false;
  let p1FlipRight = false;

  let p2Up = false;
  let p2Down = false;
  let p2SmashRaw = false;
  let p2FlipLeft = false;
  let p2FlipRight = false;

  if (pads.length > 0) {
    const pad1 = pads[0];
    const lb1 = isPressed(pad1.buttons[4]);
    const lt1 = isPressed(pad1.buttons[6]);
    const rb1 = isPressed(pad1.buttons[5]);
    const rt1 = isPressed(pad1.buttons[7]);

    if (effectiveMode === 'SPLIT_1P_2P') {
      // 1 Controller shared by 2 players:
      // P1 = Left half (Left Stick/D-Pad + LB / LT for flippers)
      const leftAxisY = pad1.axes[1] ?? 0;
      p1Up = leftAxisY < -AXIS_DEADZONE || isPressed(pad1.buttons[12]);
      p1Down = leftAxisY > AXIS_DEADZONE || isPressed(pad1.buttons[13]);
      p1SmashRaw = lb1 || lt1 || isPressed(pad1.buttons[10]);
      p1FlipLeft = lb1;
      p1FlipRight = lt1;

      // P2 = Right half (Right Stick/Y·A + RB / RT for flippers)
      const rightAxisY = pad1.axes[3] ?? 0;
      p2Up = rightAxisY < -AXIS_DEADZONE || isPressed(pad1.buttons[3]);
      p2Down = rightAxisY > AXIS_DEADZONE || isPressed(pad1.buttons[0]);
      p2SmashRaw = rb1 || rt1 || isPressed(pad1.buttons[1]) || isPressed(pad1.buttons[2]) || isPressed(pad1.buttons[11]);
      p2FlipLeft = rb1;
      p2FlipRight = rt1;
    } else {
      // 1 whole controller per player:
      // LB + LT control Left Flipper; RB + RT control Right Flipper
      const axisY1 = pad1.axes[1] ?? 0;
      const up1 = axisY1 < -AXIS_DEADZONE || isPressed(pad1.buttons[12]);
      const down1 = axisY1 > AXIS_DEADZONE || isPressed(pad1.buttons[13]);
      const smash1 =
        isPressed(pad1.buttons[0]) ||
        isPressed(pad1.buttons[2]) ||
        lb1 ||
        rb1 ||
        lt1 ||
        rt1;

      const flipLeft1 = lb1 || lt1;
      const flipRight1 = rb1 || rt1;

      if (isGuestOnline) {
        p2Up = up1;
        p2Down = down1;
        p2SmashRaw = smash1;
        p2FlipLeft = flipLeft1;
        p2FlipRight = flipRight1;
      } else {
        p1Up = up1;
        p1Down = down1;
        p1SmashRaw = smash1;
        p1FlipLeft = flipLeft1;
        p1FlipRight = flipRight1;
      }

      if (effectiveMode === 'DUAL_CONTROLLERS' && pads[1]) {
        const pad2 = pads[1];
        const lb2 = isPressed(pad2.buttons[4]);
        const lt2 = isPressed(pad2.buttons[6]);
        const rb2 = isPressed(pad2.buttons[5]);
        const rt2 = isPressed(pad2.buttons[7]);

        const axisY2 = pad2.axes[1] ?? 0;
        p2Up = axisY2 < -AXIS_DEADZONE || isPressed(pad2.buttons[12]);
        p2Down = axisY2 > AXIS_DEADZONE || isPressed(pad2.buttons[13]);
        p2SmashRaw =
          isPressed(pad2.buttons[0]) ||
          isPressed(pad2.buttons[2]) ||
          lb2 ||
          rb2 ||
          lt2 ||
          rt2;
        p2FlipLeft = lb2 || lt2;
        p2FlipRight = rb2 || rt2;
      }
    }
  }

  const p1Smash = p1SmashRaw && !prevSmashHeld.p1;
  const p2Smash = p2SmashRaw && !prevSmashHeld.p2;
  prevSmashHeld.p1 = p1SmashRaw;
  prevSmashHeld.p2 = p2SmashRaw;

  return {
    p1Up,
    p1Down,
    p1Smash,
    p1FlipLeft,
    p1FlipRight,
    p2Up,
    p2Down,
    p2Smash,
    p2FlipLeft,
    p2FlipRight,
    status: {
      count: pads.length,
      names,
      effectiveMode,
    },
  };
}
