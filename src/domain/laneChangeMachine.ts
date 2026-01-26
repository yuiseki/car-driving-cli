import { setup, assign } from "xstate";
import type { Clock } from "./clock.js";
import type { InputEvent, LaneChangeDirection, ViolationCode, VehicleState } from "./types.js";
import { applyVehicleInput, initialVehicleState } from "./vehicle.js";

export type LaneChangeContext = {
  direction: LaneChangeDirection | null;
  lastRmAt: number | null;
  lastDmAt: number | null;
  lastShAt: number | null;
  signalAt: number | null;
  steerEndAt: number | null;
  signalTooLongNotified: boolean;
  signalOffLateNotified: boolean;
  lastViolation?: ViolationCode;
  vehicle: VehicleState;
};

export type LaneChangeInput = {
  clock: Clock;
  timing: {
    W_rm: number;
    W_dm: number;
    W_sh: number;
    W_signal_pre: number;
    W_signal_max: number;
    W_complete_off: number;
  };
};

export type LaneChangeEvent =
  | InputEvent
  | { type: "RESET"; vehicle?: VehicleState }
  | { type: "TICK" };

const isInputEvent = (event: LaneChangeEvent): event is InputEvent =>
  event.type !== "RESET" && event.type !== "TICK";

const isFresh = (now: number, last?: number | null, windowSec?: number) => {
  if (last === undefined || last === null || windowSec === undefined) return false;
  return now - last <= windowSec * 1000;
};

export const createLaneChangeMachine = (input: LaneChangeInput) =>
  setup({
    types: {
      context: {} as LaneChangeContext,
      events: {} as LaneChangeEvent
    },
    guards: {
      isStale: ({ context }) =>
        !(
          isFresh(input.clock.now(), context.lastRmAt, input.timing.W_rm) &&
          isFresh(input.clock.now(), context.lastDmAt, input.timing.W_dm) &&
          isFresh(input.clock.now(), context.lastShAt, input.timing.W_sh)
        ),
      isSignalPreTooSoon: ({ context }) =>
        context.signalAt !== null &&
        input.clock.now() - context.signalAt < input.timing.W_signal_pre * 1000,
      isSignalTooLong: ({ context }) =>
        context.signalAt !== null &&
        !context.signalTooLongNotified &&
        input.clock.now() - context.signalAt > input.timing.W_signal_max * 1000,
      isSignalOffLate: ({ context }) =>
        context.steerEndAt !== null &&
        !context.signalOffLateNotified &&
        input.clock.now() - context.steerEndAt > input.timing.W_complete_off * 1000
    },
    actions: {
      applyVehicle: assign({
        vehicle: ({ context, event }) =>
          isInputEvent(event) ? applyVehicleInput(context.vehicle, event) : context.vehicle
      }),
      markRm: assign({ lastRmAt: () => input.clock.now() }),
      markDm: assign({ lastDmAt: () => input.clock.now() }),
      markSh: assign({ lastShAt: () => input.clock.now() }),
      markSignal: assign({
        signalAt: () => input.clock.now()
      }),
      markSteerEnd: assign({
        steerEndAt: () => input.clock.now()
      }),
      setDirection: assign({
        direction: ({ event }) => (event.type === "SIGNAL" ? event.direction : null)
      }),
      clearSignal: assign({
        signalAt: () => null,
        signalTooLongNotified: () => false,
        signalOffLateNotified: () => false,
        steerEndAt: () => null
      }),
      setViolation: assign({
        lastViolation: (_, { violation }: { violation: ViolationCode }) => violation
      }),
      markSignalTooLongNotified: assign({
        signalTooLongNotified: () => true
      }),
      markSignalOffLateNotified: assign({
        signalOffLateNotified: () => true
      })
    }
  }).createMachine({
    id: "lane-change",
    initial: "LC_NEED_SIGNAL",
    context: {
      direction: null,
      lastRmAt: null,
      lastDmAt: null,
      lastShAt: null,
      signalAt: null,
      steerEndAt: null,
      signalTooLongNotified: false,
      signalOffLateNotified: false,
      vehicle: initialVehicleState
    },
    on: {
      RESET: {
        target: ".LC_NEED_SIGNAL",
        actions: assign({
          vehicle: ({ event, context }) => (event.type === "RESET" ? event.vehicle ?? context.vehicle : context.vehicle)
        })
      },
      TICK: [
        {
          actions: [
            { type: "setViolation", params: { violation: "SIGNAL_ON_TOO_LONG" } },
            "markSignalTooLongNotified"
          ],
          guard: "isSignalTooLong"
        }
      ],
      "*": { actions: "applyVehicle" }
    },
    states: {
      LC_NEED_SIGNAL: {
        on: {
          SIGNAL: {
            target: "LC_NEED_RM",
            actions: ["setDirection", "markSignal"]
          },
          STEER_START: {
            target: "LC_FAIL",
            actions: { type: "setViolation", params: { violation: "NO_SIGNAL" } }
          }
        }
      },
      LC_NEED_RM: {
        on: {
          CHECK_RM: { target: "LC_NEED_DM", actions: "markRm" },
          STEER_START: {
            target: "LC_FAIL",
            actions: { type: "setViolation", params: { violation: "NO_SIGNAL" } }
          }
        }
      },
      LC_NEED_DM: {
        on: {
          CHECK_DM: {
            target: "LC_NEED_SHOULDER",
            guard: ({ context, event }) => context.direction === event.direction,
            actions: "markDm"
          },
          STEER_START: {
            target: "LC_FAIL",
            actions: { type: "setViolation", params: { violation: "NO_SHOULDER" } }
          }
        }
      },
      LC_NEED_SHOULDER: {
        on: {
          CHECK_SH: {
            target: "LC_CLEAR_TO_STEER",
            guard: ({ context, event }) => context.direction === event.direction,
            actions: "markSh"
          },
          STEER_START: {
            target: "LC_FAIL",
            actions: { type: "setViolation", params: { violation: "NO_SHOULDER" } }
          }
        }
      },
      LC_CLEAR_TO_STEER: {
        on: {
          STEER_START: [
            {
              target: "LC_FAIL",
              guard: ({ context, event }) => context.direction !== event.direction,
              actions: { type: "setViolation", params: { violation: "WRONG_SIGNAL" } }
            },
            {
              target: "LC_NEED_SIGNAL",
              guard: "isStale",
              actions: { type: "setViolation", params: { violation: "STALE_CHECKS" } }
            },
            {
              target: "LC_CLEAR_TO_STEER",
              guard: "isSignalPreTooSoon",
              actions: { type: "setViolation", params: { violation: "SIGNAL_TOO_SOON" } }
            },
            {
              target: "LC_STEERING"
            }
          ]
        },
      },
      LC_STEERING: {
        on: {
          STEER_END: { target: "LC_DONE_WAIT_SIGNAL_OFF", actions: "markSteerEnd" }
        }
      },
      LC_DONE_WAIT_SIGNAL_OFF: {
        on: {
          SIGNAL_OFF: { target: "LC_NEED_SIGNAL", actions: "clearSignal" },
          TICK: [
            {
              target: "LC_DONE_WAIT_SIGNAL_OFF",
              guard: "isSignalOffLate",
              actions: [
                { type: "setViolation", params: { violation: "SIGNAL_OFF_LATE" } },
                "markSignalOffLateNotified"
              ]
            }
          ]
        }
      },
      LC_FAIL: {
        on: {
          RESET: { target: "LC_NEED_RM" }
        }
      }
    }
  });
