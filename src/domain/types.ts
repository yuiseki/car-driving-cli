export type Gear = "N" | "1" | "2" | "3" | "4" | "5" | "R";
export type EngineState = "Running" | "Stalled";
export type TurnSignal = "Off" | "Left" | "Right" | "Hazard";
export type SteerIntent = "Straight" | "Left" | "Right";
export type PedalLevel = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;

export type VehicleState = {
  speed: 0 | 1 | 2;
  gear: Gear;
  engine: EngineState;
  turnSignal: TurnSignal;
  steerIntent: SteerIntent;
  clutchLevel: PedalLevel;
  brakeLevel: PedalLevel;
};

export type LaneChangeDirection = "Left" | "Right";

export type InputEvent =
  | { type: "DOOR_CLOSE" }
  | { type: "SEAT_ADJUST" }
  | { type: "RM_ADJUST" }
  | { type: "BELT_ON" }
  | { type: "DM_ADJUST" }
  | { type: "PARK_BRAKE_DOWN" }
  | { type: "CHECK_RM_REAR" }
  | { type: "CHECK_DM_R_REAR" }
  | { type: "CHECK_SH_R" }
  | { type: "MOVE_OFF" }
  | { type: "CHECK_RM" }
  | { type: "CHECK_DM"; direction: LaneChangeDirection }
  | { type: "CHECK_SH"; direction: LaneChangeDirection }
  | { type: "SIGNAL"; direction: LaneChangeDirection }
  | { type: "SIGNAL_OFF" }
  | { type: "STEER_START"; direction: LaneChangeDirection }
  | { type: "STEER_END" }
  | { type: "BRAKE_TOGGLE" }
  | { type: "ACCEL_TOGGLE" }
  | { type: "GEAR_SET"; gear: Gear }
  | { type: "ENGINE_START" }
  | { type: "ENGINE_STOP" }
  | { type: "PARK_BRAKE_UP" }
  | { type: "SEAT_BACK" }
  | { type: "CHECK_REAR" }
  | { type: "EXIT_VEHICLE" }
  | { type: "CLUTCH_SET"; level: PedalLevel }
  | { type: "BRAKE_SET"; level: PedalLevel }
  | { type: "PAUSE" }
  | { type: "RESUME" };

export type DrillId = "lane-change" | "signal-stop" | "move-off";

export type ViolationCode =
  | "NO_SIGNAL"
  | "NO_SHOULDER"
  | "STALE_CHECKS"
  | "WRONG_ORDER"
  | "WRONG_SIGNAL"
  | "SIGNAL_OFF_LATE"
  | "SIGNAL_ON_TOO_LONG"
  | "SIGNAL_TOO_SOON"
  | "GEAR_NOT_1"
  | "RECOVERY_ORDER"
  | "PB_NOT_DOWN";
