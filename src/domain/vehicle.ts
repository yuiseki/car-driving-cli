import type { InputEvent, VehicleState } from "./types.js";

export const initialVehicleState: VehicleState = {
  speed: 0,
  gear: "R",
  engine: "Stalled",
  turnSignal: "Off",
  steerIntent: "Straight"
};

export const applyVehicleInput = (state: VehicleState, event: InputEvent): VehicleState => {
  switch (event.type) {
    case "GEAR_SET":
      return { ...state, gear: event.gear };
    case "ENGINE_START":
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
