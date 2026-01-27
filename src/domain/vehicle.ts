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
      {
        const nextSpeed = event.level >= 1 && state.speed > 0 ? (state.speed - 1) as VehicleState["speed"] : state.speed;
        const stalled = nextSpeed === 0 && state.speed > 0 && state.clutchLevel < 1;
        return {
          ...state,
          brakeLevel: event.level,
          speed: nextSpeed,
          engine: stalled ? "Stalled" : state.engine
        };
      }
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
      {
        const nextSpeed = state.speed === 0 ? 1 : 0;
        const stalled = nextSpeed === 0 && state.speed > 0 && state.clutchLevel < 1;
        return { ...state, speed: nextSpeed, engine: stalled ? "Stalled" : state.engine };
      }
    case "ACCEL_TOGGLE":
      return { ...state, speed: state.speed === 0 ? 1 : state.speed === 1 ? 2 : 2 };
    case "MOVE_OFF":
      return { ...state, speed: state.speed === 0 ? 1 : state.speed };
    default:
      return state;
  }
};
