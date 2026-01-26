import type { AppConfig } from "./schema.js";

export const defaultConfig: AppConfig = {
  timing: {
    W_rm: 6.0,
    W_dm: 6.0,
    W_sh: 6.0,
    W_signal_pre: 0.4,
    W_complete_off: 2.0,
    W_signal_max: 8.0,
    W_confirm: 6.0,
    W_signal_off_after_move: 1.5,
    prefixTimeoutMs: 700
  },
  keymap: {
    "h": "STEER_L_START",
    "l": "STEER_R_START",
    "0": "STEER_END",
    "j": "BRAKE_TOGGLE",
    "k": "ACCEL_TOGGLE",
    "g n": "GEAR_N",
    "g 1": "GEAR_1",
    "g 2": "GEAR_2",
    "g 3": "GEAR_3",
    "g 4": "GEAR_4",
    "g 5": "GEAR_5",
    "g r": "GEAR_R",
    "m i": "CHECK_RM",
    "m h": "CHECK_DM_L",
    "m l": "CHECK_DM_R",
    "v h": "CHECK_SH_L",
    "v l": "CHECK_SH_R",
    "s h": "SIGNAL_L",
    "s l": "SIGNAL_R",
    "s o": "SIGNAL_OFF",
    "e i": "ENGINE_START",
    "e o": "ENGINE_STOP",
    "x d": "DOOR_CLOSE",
    "x s": "SEAT_ADJUST",
    "x r": "RM_ADJUST",
    "x b": "BELT_ON",
    "x p": "PEDALS_DEPRESS",
    "x m": "DM_ADJUST",
    "x k": "PARK_BRAKE_DOWN",
    "x f": "MOVE_OFF"
  }
};
