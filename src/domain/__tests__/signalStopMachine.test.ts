import { describe, expect, it } from "vitest";
import { createActor } from "xstate";
import { createSignalStopMachine } from "../signalStopMachine.js";
import { createManualClock } from "../clock.js";

const createMachine = () => {
  const clock = createManualClock(0);
  const machine = createSignalStopMachine({ clock });
  return { machine };
};

describe("signal-stop machine", () => {
  it("stalls when gear is not 1", () => {
    const { machine } = createMachine();
    const actor = createActor(machine).start();

    expect(actor.getSnapshot().value).toBe("SG_APPROACH");

    actor.send({ type: "CLUTCH_SET", level: 1 });
    actor.send({ type: "BRAKE_SET", level: 1 });
    actor.send({ type: "BRAKE_SET", level: 1 });
    expect(actor.getSnapshot().value).toBe("SG_STOPPED");

    actor.send({ type: "GEAR_SET", gear: "2" });
    actor.send({ type: "ACCEL_SET", level: 1 });

    const snapshot = actor.getSnapshot();
    expect(snapshot.value).toBe("SG_STALL_RECOVER_STEP1");
    expect(snapshot.context.lastViolation).toBe("GEAR_NOT_1");
  });

  it("recovers with correct order", () => {
    const { machine } = createMachine();
    const actor = createActor(machine).start();

    actor.send({ type: "CLUTCH_SET", level: 1 });
    actor.send({ type: "BRAKE_SET", level: 1 });
    actor.send({ type: "BRAKE_SET", level: 1 });
    actor.send({ type: "GEAR_SET", gear: "2" });
    actor.send({ type: "ACCEL_SET", level: 1 });
    expect(actor.getSnapshot().value).toBe("SG_STALL_RECOVER_STEP1");

    actor.send({ type: "GEAR_SET", gear: "N" });
    expect(actor.getSnapshot().value).toBe("SG_STALL_RECOVER_STEP2");

    actor.send({ type: "ENGINE_START" });
    expect(actor.getSnapshot().value).toBe("SG_STALL_RECOVER_STEP3");

    actor.send({ type: "GEAR_SET", gear: "1" });
    const snapshot = actor.getSnapshot();
    expect(snapshot.value).toBe("SG_GO");
    expect(snapshot.context.vehicle.gear).toBe("1");
  });

  it("keeps step on wrong recovery order", () => {
    const { machine } = createMachine();
    const actor = createActor(machine).start();

    actor.send({ type: "CLUTCH_SET", level: 1 });
    actor.send({ type: "BRAKE_SET", level: 1 });
    actor.send({ type: "BRAKE_SET", level: 1 });
    actor.send({ type: "GEAR_SET", gear: "2" });
    actor.send({ type: "ACCEL_SET", level: 1 });
    expect(actor.getSnapshot().value).toBe("SG_STALL_RECOVER_STEP1");

    actor.send({ type: "ENGINE_START" });
    const snapshot = actor.getSnapshot();
    expect(snapshot.value).toBe("SG_STALL_RECOVER_STEP1");
    expect(snapshot.context.lastViolation).toBe("RECOVERY_ORDER");
  });

  it("allows go after recovery", () => {
    const { machine } = createMachine();
    const actor = createActor(machine).start();

    actor.send({ type: "CLUTCH_SET", level: 1 });
    actor.send({ type: "BRAKE_SET", level: 1 });
    actor.send({ type: "BRAKE_SET", level: 1 });
    actor.send({ type: "GEAR_SET", gear: "2" });
    actor.send({ type: "ACCEL_SET", level: 1 });

    actor.send({ type: "GEAR_SET", gear: "N" });
    actor.send({ type: "ENGINE_START" });
    actor.send({ type: "GEAR_SET", gear: "1" });

    actor.send({ type: "ACCEL_SET", level: 1 });
    expect(actor.getSnapshot().value).toBe("SG_GO");
  });
});
