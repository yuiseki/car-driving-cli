import { describe, expect, it } from "vitest";
import { createActor } from "xstate";
import { createMoveOffMachine } from "../moveOffMachine.js";
import { createManualClock } from "../clock.js";
import { defaultConfig } from "../../config/defaultConfig.js";

const createMachine = () => {
  const clock = createManualClock(0);
  const machine = createMoveOffMachine({
    clock,
    timing: {
      W_confirm: defaultConfig.timing.W_confirm,
      W_signal_pre: defaultConfig.timing.W_signal_pre,
      W_signal_off_after_move: defaultConfig.timing.W_signal_off_after_move
    }
  });
  return { clock, machine };
};

const runToChecks = (actor: ReturnType<typeof createActor>) => {
  actor.send({ type: "DOOR_CLOSE" });
  actor.send({ type: "SEAT_ADJUST" });
  actor.send({ type: "RM_ADJUST" });
  actor.send({ type: "BELT_ON" });
  actor.send({ type: "CLUTCH_SET", level: 1 });
  actor.send({ type: "BRAKE_SET", level: 1 });
  actor.send({ type: "GEAR_SET", gear: "N" });
  actor.send({ type: "ENGINE_START" });
  actor.send({ type: "DM_ADJUST" });
  actor.send({ type: "GEAR_SET", gear: "1" });
  actor.send({ type: "PARK_BRAKE_DOWN" });
  actor.send({ type: "CHECK_RM_REAR" });
};

describe("move-off machine", () => {
  it("moves to going straight after full move-off sequence", () => {
    const { clock, machine } = createMachine();
    const actor = createActor(machine).start();

    runToChecks(actor);
    actor.send({ type: "SIGNAL", direction: "Right" });
    actor.send({ type: "CHECK_DM_R_REAR" });
    actor.send({ type: "CHECK_SH_R" });
    clock.advanceBy(500);
    actor.send({ type: "MOVE_OFF" });

    expect(actor.getSnapshot().value).toBe("ST_GOING_STRAIGHT");
  });

  it("completes the happy path", () => {
    const { clock, machine } = createMachine();
    const actor = createActor(machine).start();

    runToChecks(actor);
    actor.send({ type: "SIGNAL", direction: "Right" });
    actor.send({ type: "CHECK_DM_R_REAR" });
    actor.send({ type: "CHECK_SH_R" });
    clock.advanceBy(500);
    actor.send({ type: "MOVE_OFF" });

    expect(actor.getSnapshot().value).toBe("ST_GOING_STRAIGHT");

    actor.send({ type: "ACCEL_SET", level: 1 });
    expect(actor.getSnapshot().value).toBe("ST_DONE_WAIT_SIGNAL_OFF");

    actor.send({ type: "SIGNAL_OFF" });
    expect(actor.getSnapshot().value).toBe("ST_GOING_STRAIGHT");
  });

  it("fails when moving off without signal", () => {
    const { machine } = createMachine();
    const actor = createActor(machine).start();

    runToChecks(actor);
    actor.send({ type: "MOVE_OFF" });

    const snapshot = actor.getSnapshot();
    expect(snapshot.value).toBe("ST_FAIL");
    expect(snapshot.context.lastViolation).toBe("NO_SIGNAL");
  });

  it("fails when parking brake is not down", () => {
    const { machine } = createMachine();
    const actor = createActor(machine).start();

    actor.send({ type: "DOOR_CLOSE" });
    actor.send({ type: "SEAT_ADJUST" });
    actor.send({ type: "RM_ADJUST" });
    actor.send({ type: "BELT_ON" });
    actor.send({ type: "CLUTCH_SET", level: 1 });
    actor.send({ type: "BRAKE_SET", level: 1 });
    actor.send({ type: "GEAR_SET", gear: "N" });
    actor.send({ type: "ENGINE_START" });
    actor.send({ type: "DM_ADJUST" });
    actor.send({ type: "GEAR_SET", gear: "1" });

    actor.send({ type: "MOVE_OFF" });

    const snapshot = actor.getSnapshot();
    expect(snapshot.value).toBe("ST_FAIL");
    expect(snapshot.context.lastViolation).toBe("PB_NOT_DOWN");
  });

  it("fails when gear is not 1", () => {
    const { clock, machine } = createMachine();
    const actor = createActor(machine).start();

    runToChecks(actor);
    actor.send({ type: "SIGNAL", direction: "Right" });
    actor.send({ type: "CHECK_DM_R_REAR" });
    actor.send({ type: "CHECK_SH_R" });
    actor.send({ type: "GEAR_SET", gear: "2" });
    clock.advanceBy(500);
    actor.send({ type: "MOVE_OFF" });

    const snapshot = actor.getSnapshot();
    expect(snapshot.value).toBe("ST_FAIL");
    expect(snapshot.context.lastViolation).toBe("GEAR_NOT_1");
  });

  it("penalizes wrong order", () => {
    const { machine } = createMachine();
    const actor = createActor(machine).start();

    actor.send({ type: "DOOR_CLOSE" });
    actor.send({ type: "SEAT_ADJUST" });
    actor.send({ type: "RM_ADJUST" });
    actor.send({ type: "ENGINE_START" });

    const snapshot = actor.getSnapshot();
    expect(snapshot.value).toBe("ST_RM_ADJUSTED");
    expect(snapshot.context.lastViolation).toBe("WRONG_ORDER");
  });

  it("returns to check room mirror when checks are stale", () => {
    const { clock, machine } = createMachine();
    const actor = createActor(machine).start();

    runToChecks(actor);
    clock.advanceBy(6500);
    actor.send({ type: "SIGNAL", direction: "Right" });
    actor.send({ type: "CHECK_DM_R_REAR" });
    actor.send({ type: "CHECK_SH_R" });
    clock.advanceBy(500);
    actor.send({ type: "MOVE_OFF" });

    const snapshot = actor.getSnapshot();
    expect(snapshot.value).toBe("ST_PB_DOWN");
    expect(snapshot.context.lastViolation).toBe("STALE_CHECKS");
  });

  it("allows move-off within W_confirm", () => {
    const { clock, machine } = createMachine();
    const actor = createActor(machine).start();

    runToChecks(actor);
    actor.send({ type: "SIGNAL", direction: "Right" });
    actor.send({ type: "CHECK_DM_R_REAR" });
    actor.send({ type: "CHECK_SH_R" });
    clock.advanceBy(5500);
    actor.send({ type: "MOVE_OFF" });

    expect(actor.getSnapshot().value).toBe("ST_GOING_STRAIGHT");
  });

  it("triggers stale checks when beyond W_confirm", () => {
    const { clock, machine } = createMachine();
    const actor = createActor(machine).start();

    runToChecks(actor);
    actor.send({ type: "SIGNAL", direction: "Right" });
    actor.send({ type: "CHECK_DM_R_REAR" });
    actor.send({ type: "CHECK_SH_R" });
    clock.advanceBy(6500);
    actor.send({ type: "MOVE_OFF" });

    const snapshot = actor.getSnapshot();
    expect(snapshot.value).toBe("ST_PB_DOWN");
    expect(snapshot.context.lastViolation).toBe("STALE_CHECKS");
  });

  it("penalizes move off too soon after signal", () => {
    const { machine } = createMachine();
    const actor = createActor(machine).start();

    runToChecks(actor);
    actor.send({ type: "SIGNAL", direction: "Right" });
    actor.send({ type: "CHECK_DM_R_REAR" });
    actor.send({ type: "CHECK_SH_R" });
    actor.send({ type: "MOVE_OFF" });

    const snapshot = actor.getSnapshot();
    expect(snapshot.value).toBe("ST_CLEAR_TO_MOVE");
    expect(snapshot.context.lastViolation).toBe("SIGNAL_TOO_SOON");
  });

  it("penalizes late signal off after move", () => {
    const { clock, machine } = createMachine();
    const actor = createActor(machine).start();

    runToChecks(actor);
    actor.send({ type: "SIGNAL", direction: "Right" });
    actor.send({ type: "CHECK_DM_R_REAR" });
    actor.send({ type: "CHECK_SH_R" });
    clock.advanceBy(500);
    actor.send({ type: "MOVE_OFF" });

    actor.send({ type: "ACCEL_SET", level: 1 });
    clock.advanceBy(2000);
    actor.send({ type: "TICK" });

    const snapshot = actor.getSnapshot();
    expect(snapshot.value).toBe("ST_DONE_WAIT_SIGNAL_OFF");
    expect(snapshot.context.lastViolation).toBe("SIGNAL_OFF_LATE");

    actor.send({ type: "SIGNAL_OFF" });
    expect(actor.getSnapshot().value).toBe("ST_GOING_STRAIGHT");
  });

  it("completes parking flow and reaches done", () => {
    const { clock, machine } = createMachine();
    const actor = createActor(machine).start();

    runToChecks(actor);
    actor.send({ type: "SIGNAL", direction: "Right" });
    actor.send({ type: "CHECK_DM_R_REAR" });
    actor.send({ type: "CHECK_SH_R" });
    clock.advanceBy(500);
    actor.send({ type: "MOVE_OFF" });
    actor.send({ type: "SIGNAL_OFF" });

    actor.send({ type: "ACCEL_SET", level: 1 });
    expect(actor.getSnapshot().context.vehicle.speed).toBe(2);

    actor.send({ type: "BRAKE_SET", level: 1 });
    expect(actor.getSnapshot().value).toBe("ST_PARK_CHECK_RM");
    expect(actor.getSnapshot().context.vehicle.speed).toBe(1);

    actor.send({ type: "CHECK_RM_REAR" });
    actor.send({ type: "SIGNAL", direction: "Left" });
    actor.send({ type: "CHECK_DM", direction: "Left" });
    actor.send({ type: "CHECK_SH", direction: "Left" });
    actor.send({ type: "STEER_START", direction: "Left" });

    actor.send({ type: "CLUTCH_SET", level: 1 });
    actor.send({ type: "BRAKE_SET", level: 1 });
    expect(actor.getSnapshot().context.vehicle.speed).toBe(0);
    expect(actor.getSnapshot().value).toBe("ST_PARK_STOPPED");

    actor.send({ type: "GEAR_SET", gear: "N" });
    actor.send({ type: "PARK_BRAKE_UP" });
    actor.send({ type: "ENGINE_STOP" });
    actor.send({ type: "GEAR_SET", gear: "R" });
    actor.send({ type: "SEAT_BACK" });
    actor.send({ type: "CHECK_SH", direction: "Right" });
    actor.send({ type: "EXIT_VEHICLE" });
    actor.send({ type: "DOOR_CLOSE" });

    expect(actor.getSnapshot().value).toBe("ST_PARK_DONE");
  });
});
