import type { InputEvent } from "../domain/types.js";
import type { AppConfig } from "../config/schema.js";

export const resolveKeymap = (config: AppConfig): Record<string, InputEvent> => {
  const map: Record<string, InputEvent> = {};
  for (const [sequence, eventName] of Object.entries(config.keymap)) {
    map[sequence] = parseEvent(eventName);
  }
  return map;
};

const parseEvent = (name: string): InputEvent => {
  switch (name) {
    case "CHECK_RM":
      return { type: "CHECK_RM" };
    case "CHECK_RM_REAR":
      return { type: "CHECK_RM_REAR" };
    case "CHECK_DM_L":
      return { type: "CHECK_DM", direction: "Left" };
    case "CHECK_DM_R":
      return { type: "CHECK_DM", direction: "Right" };
    case "CHECK_DM_R_REAR":
      return { type: "CHECK_DM_R_REAR" };
    case "CHECK_SH_L":
      return { type: "CHECK_SH", direction: "Left" };
    case "CHECK_SH_R":
      return { type: "CHECK_SH", direction: "Right" };
    case "CHECK_SH_R_REAR":
      return { type: "CHECK_SH_R" };
    case "SIGNAL_L":
      return { type: "SIGNAL", direction: "Left" };
    case "SIGNAL_R":
      return { type: "SIGNAL", direction: "Right" };
    case "SIGNAL_OFF":
      return { type: "SIGNAL_OFF" };
    case "STEER_L_START":
      return { type: "STEER_START", direction: "Left" };
    case "STEER_R_START":
      return { type: "STEER_START", direction: "Right" };
    case "STEER_END":
      return { type: "STEER_END" };
    case "BRAKE_TOGGLE":
      return { type: "BRAKE_TOGGLE" };
    case "ACCEL_TOGGLE":
      return { type: "ACCEL_TOGGLE" };
    case "GEAR_N":
      return { type: "GEAR_SET", gear: "N" };
    case "GEAR_1":
      return { type: "GEAR_SET", gear: "1" };
    case "GEAR_2":
      return { type: "GEAR_SET", gear: "2" };
    case "GEAR_3":
      return { type: "GEAR_SET", gear: "3" };
    case "GEAR_4":
      return { type: "GEAR_SET", gear: "4" };
    case "GEAR_5":
      return { type: "GEAR_SET", gear: "5" };
    case "GEAR_R":
      return { type: "GEAR_SET", gear: "R" };
    case "ENGINE_START":
      return { type: "ENGINE_START" };
    case "ENGINE_STOP":
      return { type: "ENGINE_STOP" };
    case "DOOR_CLOSE":
      return { type: "DOOR_CLOSE" };
    case "SEAT_ADJUST":
      return { type: "SEAT_ADJUST" };
    case "RM_ADJUST":
      return { type: "RM_ADJUST" };
    case "BELT_ON":
      return { type: "BELT_ON" };
    case "PEDALS_DEPRESS":
      return { type: "PEDALS_DEPRESS" };
    case "DM_ADJUST":
      return { type: "DM_ADJUST" };
    case "PARK_BRAKE_DOWN":
      return { type: "PARK_BRAKE_DOWN" };
    case "MOVE_OFF":
      return { type: "MOVE_OFF" };
    default:
      return { type: "PAUSE" };
  }
};
