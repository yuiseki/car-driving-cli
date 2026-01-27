import { describe, expect, it } from "vitest";
import { createActor } from "xstate";
import { createMoveOffMachine } from "../../domain/moveOffMachine.js";
import { createManualClock } from "../../domain/clock.js";
import { makeT } from "../../i18n/i18n.js";
import { getExpectedAction } from "../expectedAction.js";
import { createLaneChangeMachine } from "../../domain/laneChangeMachine.js";

describe("getExpectedAction", () => {
  it("returns accel prompt after move-off sequence", () => {
    const clock = createManualClock(0);
    const machine = createMoveOffMachine({
      clock,
      timing: {
        W_confirm: 2.0,
        W_signal_pre: 0.4,
        W_signal_off_after_move: 1.5
      }
    });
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
    actor.send({ type: "PARK_BRAKE_DOWN" });
    actor.send({ type: "CHECK_RM" });
    actor.send({ type: "SIGNAL", direction: "Right" });
    actor.send({ type: "CHECK_DM", direction: "Right" });
    actor.send({ type: "CHECK_SH", direction: "Right" });
    clock.advanceBy(500);
    actor.send({ type: "MOVE_OFF" });

    expect(actor.getSnapshot().value).toBe("ST_GOING_STRAIGHT");

    const t = makeT("ja");
    const expected = getExpectedAction(
      actor.getSnapshot().value,
      t,
      "MOVE_OFF",
      actor.getSnapshot().context.vehicle,
      actor.getSnapshot().context.lastViolation
    );
    expect(expected?.label).toBe("アクセルを踏む (j 1)");
  });

  it("returns lane-change next action based on state", () => {
    const clock = createManualClock(0);
    const machine = createLaneChangeMachine({
      clock,
      timing: {
        W_rm: 2.0,
        W_dm: 2.0,
        W_sh: 2.0,
        W_signal_pre: 0.4,
        W_signal_max: 3.0,
        W_complete_off: 1.5
      }
    });
    const actor = createActor(machine).start();
    const t = makeT("ja");

    const expected = getExpectedAction(actor.getSnapshot().value, t);
    expect(expected?.label).toBe("右合図");
    expect(expected?.hint).toBe("u l");
  });
});
