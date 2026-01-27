import { makeT } from "../i18n/i18n.js";
import type { VehicleState, ViolationCode } from "../domain/types.js";

export type ExpectedAction = {
  label: string;
  hint?: string;
};

export const getExpectedAction = (
  stateValue: unknown,
  t: (key: Parameters<ReturnType<typeof makeT>>[0], vars?: Record<string, string>) => string,
  lastInputType?: string,
  vehicle?: VehicleState,
  lastViolation?: ViolationCode
) => {
  if (typeof stateValue !== "string") return null;
  if (
    lastInputType === "ACCEL_TOGGLE" &&
    (vehicle?.speed ?? 0) > 0 &&
    stateValue.startsWith("ST_")
  ) {
    return null;
  }
  if (lastInputType === "MOVE_OFF" && (vehicle?.speed ?? 0) > 0) {
    return { label: t("expectedAccel"), hint: "k" };
  }
  if (stateValue === "ST_PB_DOWN" && lastInputType === "MOVE_OFF" && lastViolation === "STALE_CHECKS") {
    return { label: t("actionCheckRmRear"), hint: "m i" };
  }
  switch (stateValue) {
    case "ST_IDLE":
      return { label: t("actionDoorClose"), hint: "x d" };
    case "ST_DOOR_CLOSED":
      return { label: t("actionSeatAdjust"), hint: "x s" };
    case "ST_SEAT_ADJUSTED":
      return { label: t("actionRmAdjust"), hint: "x r" };
    case "ST_RM_ADJUSTED":
      return { label: t("actionBeltOn"), hint: "x b" };
    case "ST_BELT_ON":
      if ((vehicle?.clutchLevel ?? 0) < 1) {
        return { label: t("actionClutchPress"), hint: "c 1" };
      }
      if ((vehicle?.brakeLevel ?? 0) < 1) {
        return { label: t("actionBrakePress"), hint: "b 1" };
      }
      return { label: t("actionGearNeutral"), hint: "g n" };
    case "ST_PEDALS_DEPRESSED":
      return { label: t("actionGearNeutral"), hint: "g n" };
    case "ST_GEAR_NEUTRAL":
      return { label: t("actionEngineStart"), hint: "e i" };
    case "ST_ENGINE_RUNNING":
      return { label: t("actionDmAdjust"), hint: "x m" };
    case "ST_DM_ADJUSTED":
      return { label: t("actionGearFirst"), hint: "g 1" };
    case "ST_GEAR_1":
      return { label: t("actionParkBrakeDown"), hint: "x k" };
    case "ST_PB_DOWN":
      return { label: t("actionCheckRmRear"), hint: "m i" };
    case "ST_CHECK_RM":
      return { label: t("actionSignalRight"), hint: "s l" };
    case "ST_SIGNAL_RIGHT":
      return { label: t("actionCheckDmRightRear"), hint: "m l" };
    case "ST_CHECK_DM_R":
      return { label: t("actionCheckShoulderRight"), hint: "v l" };
    case "ST_CLEAR_TO_MOVE":
      return { label: t("actionMoveOff"), hint: "x f" };
    case "ST_GOING_STRAIGHT":
      return { label: t("expectedAccel"), hint: "k" };
    case "LC_NEED_RM":
      return { label: t("actionCheckRmRear"), hint: "m i" };
    case "LC_NEED_SIGNAL":
      return { label: t("actionSignalRight"), hint: "s l" };
    case "LC_NEED_DM":
      return { label: t("actionCheckDmRightRear"), hint: "m l" };
    case "LC_NEED_SHOULDER":
      return { label: t("actionCheckShoulderRight"), hint: "v l" };
    case "LC_CLEAR_TO_STEER":
      return { label: t("actionSteerRight"), hint: "l" };
    case "LC_STEERING":
      return { label: t("actionSteerEnd"), hint: "0" };
    case "LC_DONE_WAIT_SIGNAL_OFF":
      return { label: t("actionSignalOff"), hint: "s o" };
    default:
      return null;
  }
};
