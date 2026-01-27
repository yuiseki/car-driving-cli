import type { InputEvent } from "../domain/types.js";
import type { makeT } from "../i18n/i18n.js";

export const formatResultMessage = (
  event: InputEvent,
  t: (key: Parameters<ReturnType<typeof makeT>>[0], vars?: Record<string, string>) => string
) => {
  switch (event.type) {
    case "DOOR_CLOSE":
      return t("resultDoorClose");
    case "SEAT_ADJUST":
      return t("resultSeatAdjust");
    case "RM_ADJUST":
      return t("resultRmAdjust");
    case "BELT_ON":
      return t("resultBeltOn");
    case "CLUTCH_SET":
      return t("resultClutchSet");
    case "BRAKE_SET":
      return t("resultBrakeSet");
    case "GEAR_SET":
      return t("resultGearSet", { gear: event.gear });
    case "ENGINE_START":
      return t("resultEngineStart");
    case "ENGINE_STOP":
      return t("resultEngineStop");
    case "PARK_BRAKE_UP":
      return t("resultParkBrakeUp");
    case "SEAT_BACK":
      return t("resultSeatBack");
    case "CHECK_REAR":
      return t("resultCheckRear");
    case "EXIT_VEHICLE":
      return t("resultExitVehicle");
    case "DM_ADJUST":
      return t("resultDmAdjust");
    case "PARK_BRAKE_DOWN":
      return t("resultParkBrakeDown");
    case "CHECK_RM_REAR":
      return t("resultCheckRmRear");
    case "SIGNAL":
      return event.direction === "Left" ? t("resultSignalLeft") : t("resultSignalRight");
    case "SIGNAL_OFF":
      return t("resultSignalOff");
    case "CHECK_DM_R_REAR":
      return t("resultCheckDmRightRear");
    case "CHECK_SH_R":
      return t("resultCheckShRightRear");
    case "MOVE_OFF":
      return t("resultMoveOff");
    case "CHECK_RM":
      return t("resultCheckRm");
    case "CHECK_DM":
      return event.direction === "Left" ? t("resultCheckDmLeft") : t("resultCheckDmRight");
    case "CHECK_SH":
      return event.direction === "Left" ? t("resultCheckShLeft") : t("resultCheckShRight");
    case "STEER_START":
      return event.direction === "Left" ? t("resultSteerLeft") : t("resultSteerRight");
    case "STEER_END":
      return t("resultSteerEnd");
    case "BRAKE_TOGGLE":
      return t("resultBrakeToggle");
    case "ACCEL_TOGGLE":
      return t("resultAccelToggle");
    default:
      return t("accepted", { event: event.type });
  }
};
