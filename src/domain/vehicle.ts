import type { InputEvent, VehicleState } from "./types.js";

export const initialVehicleState: VehicleState = {
  speed: 0,
  gear: "R",
  engine: "Stalled",
  turnSignal: "Off",
  steerIntent: "Straight",
  clutchLevel: 0,
  brakeLevel: 0
};

export const applyVehicleInput = (state: VehicleState, event: InputEvent): VehicleState => {
  switch (event.type) {
    case "CLUTCH_SET":
      return { ...state, clutchLevel: event.level };
    case "BRAKE_SET":
      return { ...state, brakeLevel: event.level };
    case "GEAR_SET":
      if (state.clutchLevel < 1) return state;
      return { ...state, gear: event.gear };
    case "ENGINE_START":
      if (state.clutchLevel < 1 || state.brakeLevel < 1) return state;
      return { ...state, engine: "Running" };
    case "ENGINE_STOP":
      return { ...state, engine: "Stalled" };
    case "SIGNAL":
      return { ...state, turnSignal: event.direction === "Left" ? "Left" : "Right" };
    case "SIGNAL_OFF":
      return { ...state, turnSignal: "Off" };
    case "STEER_START":
      return { ...state, steerIntent: event.direction === "Left" ? "Left" : "Right" };
    case "STEER_END":
      return { ...state, steerIntent: "Straight" };
    case "BRAKE_TOGGLE":
      return { ...state, speed: state.speed === 0 ? 1 : 0 };
    case "ACCEL_TOGGLE":
      return { ...state, speed: state.speed === 0 ? 1 : state.speed === 1 ? 2 : 2 };
    case "MOVE_OFF":
      return { ...state, speed: state.speed === 0 ? 1 : state.speed };
    default:
      return state;
  }
};
