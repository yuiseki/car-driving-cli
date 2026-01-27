import { describe, expect, it } from "vitest";
import type { VehicleState } from "../types.js";
import { applyVehicleInput, initialVehicleState } from "../vehicle.js";

describe("applyVehicleInput", () => {
  it("blocks engine start until clutch and brake are fully pressed", () => {
    let state = { ...initialVehicleState };

    state = applyVehicleInput(state, { type: "ENGINE_START" });
    expect(state.engine).toBe("Stalled");

    state = applyVehicleInput(state, { type: "CLUTCH_SET", level: 1 });
    state = applyVehicleInput(state, { type: "ENGINE_START" });
    expect(state.engine).toBe("Stalled");

    state = applyVehicleInput(state, { type: "BRAKE_SET", level: 1 });
    state = applyVehicleInput(state, { type: "ENGINE_START" });
    expect(state.engine).toBe("Running");
  });

  it("blocks gear change until clutch is fully pressed", () => {
    let state = { ...initialVehicleState };

    state = applyVehicleInput(state, { type: "GEAR_SET", gear: "N" });
    expect(state.gear).toBe("R");

    state = applyVehicleInput(state, { type: "CLUTCH_SET", level: 1 });
    state = applyVehicleInput(state, { type: "GEAR_SET", gear: "N" });
    expect(state.gear).toBe("N");
  });

  it("stalls engine when braking to zero without clutch", () => {
    let state: VehicleState = { ...initialVehicleState, engine: "Running", speed: 1 };

    state = applyVehicleInput(state, { type: "BRAKE_SET", level: 1 });
    expect(state.speed).toBe(0);
    expect(state.engine).toBe("Stalled");
  });
});
