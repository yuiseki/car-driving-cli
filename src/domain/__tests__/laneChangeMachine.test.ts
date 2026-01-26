import { describe, expect, it } from "vitest";
import { createActor } from "xstate";
import { createLaneChangeMachine } from "../laneChangeMachine.js";
import { createManualClock } from "../clock.js";
import { defaultConfig } from "../../config/defaultConfig.js";

const createMachine = () => {
  const clock = createManualClock(0);
  const machine = createLaneChangeMachine({
    clock,
    timing: {
      W_rm: 2.0,
      W_dm: 1.5,
      W_sh: 1.0,
      W_signal_pre: 0.4,
      W_signal_max: 8.0,
      W_complete_off: 2.0
    }
  });
  return { clock, machine };
};

describe("lane-change machine", () => {
  it("completes the happy path", () => {
    const { clock, machine } = createMachine();
    const actor = createActor(machine).start();

    expect(actor.getSnapshot().value).toBe("LC_NEED_RM");

    actor.send({ type: "CHECK_RM" });
    expect(actor.getSnapshot().value).toBe("LC_NEED_SIGNAL");

    actor.send({ type: "SIGNAL", direction: "Left" });
    expect(actor.getSnapshot().value).toBe("LC_NEED_DM");

    actor.send({ type: "CHECK_DM", direction: "Left" });
    expect(actor.getSnapshot().value).toBe("LC_NEED_SHOULDER");

    actor.send({ type: "CHECK_SH", direction: "Left" });
    expect(actor.getSnapshot().value).toBe("LC_CLEAR_TO_STEER");

    clock.advanceBy(500);
    actor.send({ type: "STEER_START", direction: "Left" });
    expect(actor.getSnapshot().value).toBe("LC_STEERING");

    actor.send({ type: "STEER_END" });
    expect(actor.getSnapshot().value).toBe("LC_DONE_WAIT_SIGNAL_OFF");

    actor.send({ type: "SIGNAL_OFF" });
    expect(actor.getSnapshot().value).toBe("LC_NEED_RM");
  });

  it("completes with human-like delays using defaultConfig timings", () => {
    const clock = createManualClock(0);
    const machine = createLaneChangeMachine({
      clock,
      timing: {
        W_rm: defaultConfig.timing.W_rm,
        W_dm: defaultConfig.timing.W_dm,
        W_sh: defaultConfig.timing.W_sh,
        W_signal_pre: defaultConfig.timing.W_signal_pre,
        W_signal_max: defaultConfig.timing.W_signal_max,
        W_complete_off: defaultConfig.timing.W_complete_off
      }
    });
    const actor = createActor(machine).start();

    actor.send({ type: "CHECK_RM" });
    clock.advanceBy(1500);
    actor.send({ type: "SIGNAL", direction: "Right" });
    clock.advanceBy(1500);
    actor.send({ type: "CHECK_DM", direction: "Right" });
    clock.advanceBy(1500);
    actor.send({ type: "CHECK_SH", direction: "Right" });
    clock.advanceBy(800);
    actor.send({ type: "STEER_START", direction: "Right" });
    actor.send({ type: "STEER_END" });
    actor.send({ type: "SIGNAL_OFF" });

    expect(actor.getSnapshot().value).toBe("LC_NEED_RM");
    expect(actor.getSnapshot().context.lastViolation).not.toBe("STALE_CHECKS");
  });

  it("fails when steering without signal", () => {
    const { machine } = createMachine();
    const actor = createActor(machine).start();

    actor.send({ type: "CHECK_RM" });
    actor.send({ type: "STEER_START", direction: "Left" });

    const snapshot = actor.getSnapshot();
    expect(snapshot.value).toBe("LC_FAIL");
    expect(snapshot.context.lastViolation).toBe("NO_SIGNAL");
  });

  it("fails when steering without shoulder check", () => {
    const { machine } = createMachine();
    const actor = createActor(machine).start();

    actor.send({ type: "CHECK_RM" });
    actor.send({ type: "SIGNAL", direction: "Left" });
    actor.send({ type: "CHECK_DM", direction: "Left" });
    actor.send({ type: "STEER_START", direction: "Left" });

    const snapshot = actor.getSnapshot();
    expect(snapshot.value).toBe("LC_FAIL");
    expect(snapshot.context.lastViolation).toBe("NO_SHOULDER");
  });

  it("returns to start when RM freshness is stale", () => {
    const { clock, machine } = createMachine();
    const actor = createActor(machine).start();

    actor.send({ type: "CHECK_RM" });
    clock.advanceBy(2500);
    actor.send({ type: "SIGNAL", direction: "Left" });
    actor.send({ type: "CHECK_DM", direction: "Left" });
    actor.send({ type: "CHECK_SH", direction: "Left" });
    actor.send({ type: "STEER_START", direction: "Left" });

    const snapshot = actor.getSnapshot();
    expect(snapshot.value).toBe("LC_NEED_RM");
    expect(snapshot.context.lastViolation).toBe("STALE_CHECKS");
  });

  it("returns to start when SH freshness is stale", () => {
    const { clock, machine } = createMachine();
    const actor = createActor(machine).start();

    actor.send({ type: "CHECK_RM" });
    actor.send({ type: "SIGNAL", direction: "Left" });
    actor.send({ type: "CHECK_DM", direction: "Left" });
    actor.send({ type: "CHECK_SH", direction: "Left" });
    clock.advanceBy(1500);
    actor.send({ type: "STEER_START", direction: "Left" });

    const snapshot = actor.getSnapshot();
    expect(snapshot.value).toBe("LC_NEED_RM");
    expect(snapshot.context.lastViolation).toBe("STALE_CHECKS");
  });

  it("penalizes steering too soon after signal", () => {
    const { machine } = createMachine();
    const actor = createActor(machine).start();

    actor.send({ type: "CHECK_RM" });
    actor.send({ type: "SIGNAL", direction: "Left" });
    actor.send({ type: "CHECK_DM", direction: "Left" });
    actor.send({ type: "CHECK_SH", direction: "Left" });
    actor.send({ type: "STEER_START", direction: "Left" });

    const snapshot = actor.getSnapshot();
    expect(snapshot.value).toBe("LC_CLEAR_TO_STEER");
    expect(snapshot.context.lastViolation).toBe("SIGNAL_TOO_SOON");
  });

  it("flags signal off late", () => {
    const { clock, machine } = createMachine();
    const actor = createActor(machine).start();

    actor.send({ type: "CHECK_RM" });
    actor.send({ type: "SIGNAL", direction: "Left" });
    actor.send({ type: "CHECK_DM", direction: "Left" });
    actor.send({ type: "CHECK_SH", direction: "Left" });
    clock.advanceBy(500);
    actor.send({ type: "STEER_START", direction: "Left" });
    actor.send({ type: "STEER_END" });

    clock.advanceBy(2500);
    actor.send({ type: "TICK" });

    const snapshot = actor.getSnapshot();
    expect(snapshot.value).toBe("LC_DONE_WAIT_SIGNAL_OFF");
    expect(snapshot.context.lastViolation).toBe("SIGNAL_OFF_LATE");
  });

  it("flags signal too long", () => {
    const { clock, machine } = createMachine();
    const actor = createActor(machine).start();

    actor.send({ type: "CHECK_RM" });
    actor.send({ type: "SIGNAL", direction: "Left" });
    clock.advanceBy(9000);
    actor.send({ type: "TICK" });

    const snapshot = actor.getSnapshot();
    expect(snapshot.context.lastViolation).toBe("SIGNAL_ON_TOO_LONG");
  });
});
