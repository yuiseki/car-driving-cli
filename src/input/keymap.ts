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
    case "ACCEL_0":
      return { type: "ACCEL_SET", level: 0 };
    case "ACCEL_1":
      return { type: "ACCEL_SET", level: 1 };
    case "ACCEL_2":
      return { type: "ACCEL_SET", level: 2 };
    case "ACCEL_3":
      return { type: "ACCEL_SET", level: 3 };
    case "ACCEL_4":
      return { type: "ACCEL_SET", level: 4 };
    case "ACCEL_5":
      return { type: "ACCEL_SET", level: 5 };
    case "ACCEL_6":
      return { type: "ACCEL_SET", level: 6 };
    case "ACCEL_7":
      return { type: "ACCEL_SET", level: 7 };
    case "ACCEL_8":
      return { type: "ACCEL_SET", level: 8 };
    case "ACCEL_9":
      return { type: "ACCEL_SET", level: 9 };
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
    case "PARK_BRAKE_UP":
      return { type: "PARK_BRAKE_UP" };
    case "SEAT_BACK":
      return { type: "SEAT_BACK" };
    case "EXIT_VEHICLE":
      return { type: "EXIT_VEHICLE" };
    case "CLUTCH_0":
      return { type: "CLUTCH_SET", level: 0 };
    case "CLUTCH_1":
      return { type: "CLUTCH_SET", level: 1 };
    case "CLUTCH_2":
      return { type: "CLUTCH_SET", level: 2 };
    case "CLUTCH_3":
      return { type: "CLUTCH_SET", level: 3 };
    case "CLUTCH_4":
      return { type: "CLUTCH_SET", level: 4 };
    case "CLUTCH_5":
      return { type: "CLUTCH_SET", level: 5 };
    case "CLUTCH_6":
      return { type: "CLUTCH_SET", level: 6 };
    case "CLUTCH_7":
      return { type: "CLUTCH_SET", level: 7 };
    case "CLUTCH_8":
      return { type: "CLUTCH_SET", level: 8 };
    case "CLUTCH_9":
      return { type: "CLUTCH_SET", level: 9 };
    case "BRAKE_0":
      return { type: "BRAKE_SET", level: 0 };
    case "BRAKE_1":
      return { type: "BRAKE_SET", level: 1 };
    case "BRAKE_2":
      return { type: "BRAKE_SET", level: 2 };
    case "BRAKE_3":
      return { type: "BRAKE_SET", level: 3 };
    case "BRAKE_4":
      return { type: "BRAKE_SET", level: 4 };
    case "BRAKE_5":
      return { type: "BRAKE_SET", level: 5 };
    case "BRAKE_6":
      return { type: "BRAKE_SET", level: 6 };
    case "BRAKE_7":
      return { type: "BRAKE_SET", level: 7 };
    case "BRAKE_8":
      return { type: "BRAKE_SET", level: 8 };
    case "BRAKE_9":
      return { type: "BRAKE_SET", level: 9 };
    case "DOOR_CLOSE":
      return { type: "DOOR_CLOSE" };
    case "SEAT_ADJUST":
      return { type: "SEAT_ADJUST" };
    case "RM_ADJUST":
      return { type: "RM_ADJUST" };
    case "BELT_ON":
      return { type: "BELT_ON" };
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
