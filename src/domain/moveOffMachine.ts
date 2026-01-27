import { setup, assign } from "xstate";
import type { Clock } from "./clock.js";
import type { InputEvent, ViolationCode, VehicleState } from "./types.js";
import { applyVehicleInput, initialVehicleState } from "./vehicle.js";

export type MoveOffContext = {
  lastViolation?: ViolationCode;
  vehicle: VehicleState;
  checkRmAt: number | null;
  checkDmAt: number | null;
  checkShAt: number | null;
  signalAt: number | null;
  moveOffAt: number | null;
  signalOffLateNotified: boolean;
};

export type MoveOffInput = {
  clock: Clock;
  timing: {
    W_confirm: number;
    W_signal_pre: number;
    W_signal_off_after_move: number;
  };
};

export type MoveOffEvent =
  | InputEvent
  | { type: "RESET"; vehicle?: VehicleState }
  | { type: "SKIP_TO_GOING"; vehicle?: VehicleState }
  | { type: "ENTER_PARKING" }
  | { type: "TICK" };

const isInputEvent = (event: MoveOffEvent): event is InputEvent =>
  event.type !== "RESET" && event.type !== "TICK";

const isFresh = (now: number, last: number | null, windowSec: number) => {
  if (last === null) return false;
  return now - last <= windowSec * 1000;
};

export const createMoveOffMachine = (input: MoveOffInput) =>
  setup({
    types: {
      context: {} as MoveOffContext,
      events: {} as MoveOffEvent
    },
    guards: {
      isOrderEvent: ({ event }) =>
        [
          "DOOR_CLOSE",
          "SEAT_ADJUST",
          "RM_ADJUST",
          "BELT_ON",
          "CLUTCH_SET",
          "BRAKE_SET",
          "GEAR_SET",
          "ENGINE_START",
          "DM_ADJUST",
          "PARK_BRAKE_DOWN",
          "CHECK_RM_REAR",
          "SIGNAL",
          "CHECK_DM_R_REAR",
          "CHECK_SH_R",
          "MOVE_OFF",
          "SIGNAL_OFF"
        ].includes(event.type),
      isOrderEventExceptMoveOff: ({ event }) =>
        event.type !== "MOVE_OFF" &&
        [
          "DOOR_CLOSE",
          "SEAT_ADJUST",
          "RM_ADJUST",
          "BELT_ON",
          "CLUTCH_SET",
          "BRAKE_SET",
          "GEAR_SET",
          "ENGINE_START",
          "DM_ADJUST",
          "PARK_BRAKE_DOWN",
          "CHECK_RM_REAR",
          "SIGNAL",
          "CHECK_DM_R_REAR",
          "CHECK_SH_R",
          "MOVE_OFF",
          "SIGNAL_OFF"
        ].includes(event.type),
      isInputEvent: ({ event }) => isInputEvent(event),
      isSignalOn: ({ context }) => context.vehicle.turnSignal !== "Off",
      confirmFresh: ({ context }) => {
        const now = input.clock.now();
        return (
          isFresh(now, context.checkRmAt, input.timing.W_confirm) &&
          isFresh(now, context.checkDmAt, input.timing.W_confirm) &&
          isFresh(now, context.checkShAt, input.timing.W_confirm)
        );
      },
      signalPreTooSoon: ({ context }) =>
        context.signalAt !== null &&
        input.clock.now() - context.signalAt < input.timing.W_signal_pre * 1000,
      signalOffLate: ({ context }) =>
        context.moveOffAt !== null &&
        !context.signalOffLateNotified &&
        input.clock.now() - context.moveOffAt > input.timing.W_signal_off_after_move * 1000,
      pedalsPressed: ({ context, event }) => {
        const clutch = event.type === "CLUTCH_SET" ? event.level : context.vehicle.clutchLevel;
        const brake = event.type === "BRAKE_SET" ? event.level : context.vehicle.brakeLevel;
        return clutch >= 1 && brake >= 1;
      },
      startable: ({ context }) => context.vehicle.clutchLevel >= 1 && context.vehicle.brakeLevel >= 1,
      brakePressed: ({ event }) =>
        (event.type === "BRAKE_SET" && event.level >= 1) || event.type === "BRAKE_TOGGLE",
      stoppedWithClutch: ({ context }) => context.vehicle.speed === 0 && context.vehicle.clutchLevel >= 1
    },
    actions: {
      applyVehicle: assign({
        vehicle: ({ context, event }) =>
          isInputEvent(event) ? applyVehicleInput(context.vehicle, event) : context.vehicle
      }),
      setViolation: assign({
        lastViolation: (_, { violation }: { violation: ViolationCode }) => violation
      }),
      markCheckRm: assign({ checkRmAt: () => input.clock.now() }),
      markCheckDm: assign({ checkDmAt: () => input.clock.now() }),
      markCheckSh: assign({ checkShAt: () => input.clock.now() }),
      markSignal: assign({ signalAt: () => input.clock.now() }),
      markMoveOff: assign({ moveOffAt: () => input.clock.now() }),
      resetChecks: assign({
        checkRmAt: () => null,
        checkDmAt: () => null,
        checkShAt: () => null
      }),
      markSignalOffLateNotified: assign({ signalOffLateNotified: () => true }),
      markWrongOrder: assign({
        lastViolation: () => "WRONG_ORDER"
      })
    }
  }).createMachine({
    id: "move-off",
    initial: "ST_IDLE",
    context: {
      vehicle: initialVehicleState,
      checkRmAt: null,
      checkDmAt: null,
      checkShAt: null,
      signalAt: null,
      moveOffAt: null,
      signalOffLateNotified: false
    },
    on: {
      RESET: {
        target: ".ST_IDLE",
        actions: assign({
          vehicle: ({ event, context }) => (event.type === "RESET" ? event.vehicle ?? context.vehicle : context.vehicle)
        })
      },
      SKIP_TO_GOING: {
        target: ".ST_GOING_STRAIGHT",
        actions: assign({
          vehicle: ({ event, context }) =>
            event.type === "SKIP_TO_GOING" ? event.vehicle ?? context.vehicle : context.vehicle
        })
      },
      "*": { guard: "isInputEvent", actions: "applyVehicle" }
    },
    states: {
      ST_IDLE: {
        on: {
          DOOR_CLOSE: { target: "ST_DOOR_CLOSED" },
          "*": { guard: "isOrderEvent", actions: ["applyVehicle", "markWrongOrder"] }
        }
      },
      ST_DOOR_CLOSED: {
        on: {
          SEAT_ADJUST: { target: "ST_SEAT_ADJUSTED" },
          "*": { guard: "isOrderEvent", actions: ["applyVehicle", "markWrongOrder"] }
        }
      },
      ST_SEAT_ADJUSTED: {
        on: {
          RM_ADJUST: { target: "ST_RM_ADJUSTED" },
          "*": { guard: "isOrderEvent", actions: ["applyVehicle", "markWrongOrder"] }
        }
      },
      ST_RM_ADJUSTED: {
        on: {
          BELT_ON: { target: "ST_BELT_ON" },
          "*": { guard: "isOrderEvent", actions: ["applyVehicle", "markWrongOrder"] }
        }
      },
      ST_BELT_ON: {
        on: {
          CLUTCH_SET: [
            { target: "ST_PEDALS_DEPRESSED", guard: "pedalsPressed", actions: "applyVehicle" },
            { target: "ST_BELT_ON", actions: "applyVehicle" }
          ],
          BRAKE_SET: [
            { target: "ST_PEDALS_DEPRESSED", guard: "pedalsPressed", actions: "applyVehicle" },
            { target: "ST_BELT_ON", actions: "applyVehicle" }
          ],
          "*": { guard: "isOrderEvent", actions: ["applyVehicle", "markWrongOrder"] }
        }
      },
      ST_PEDALS_DEPRESSED: {
        on: {
          GEAR_SET: [
            {
              target: "ST_GEAR_NEUTRAL",
              guard: ({ event, context }) => event.gear === "N" && context.vehicle.clutchLevel >= 1,
              actions: "applyVehicle"
            },
            {
              target: "ST_PEDALS_DEPRESSED",
              actions: ["applyVehicle", "markWrongOrder"]
            }
          ],
          "*": { guard: "isOrderEvent", actions: ["applyVehicle", "markWrongOrder"] }
        }
      },
      ST_GEAR_NEUTRAL: {
        on: {
          ENGINE_START: [
            { target: "ST_ENGINE_RUNNING", guard: "startable", actions: "applyVehicle" },
            { target: "ST_GEAR_NEUTRAL", actions: ["applyVehicle", "markWrongOrder"] }
          ],
          "*": { guard: "isOrderEvent", actions: ["applyVehicle", "markWrongOrder"] }
        }
      },
      ST_ENGINE_RUNNING: {
        on: {
          DM_ADJUST: { target: "ST_DM_ADJUSTED" },
          "*": { guard: "isOrderEvent", actions: ["applyVehicle", "markWrongOrder"] }
        }
      },
      ST_DM_ADJUSTED: {
        on: {
          GEAR_SET: [
            {
              target: "ST_GEAR_1",
              guard: ({ event, context }) => event.gear === "1" && context.vehicle.clutchLevel >= 1,
              actions: "applyVehicle"
            },
            {
              target: "ST_DM_ADJUSTED",
              actions: ["applyVehicle", "markWrongOrder"]
            }
          ],
          "*": { guard: "isOrderEvent", actions: ["applyVehicle", "markWrongOrder"] }
        }
      },
      ST_GEAR_1: {
        on: {
          PARK_BRAKE_DOWN: { target: "ST_PB_DOWN" },
          MOVE_OFF: {
            target: "ST_FAIL",
            actions: { type: "setViolation", params: { violation: "PB_NOT_DOWN" } }
          },
          "*": { guard: "isOrderEventExceptMoveOff", actions: ["applyVehicle", "markWrongOrder"] }
        }
      },
      ST_PB_DOWN: {
        on: {
          CHECK_RM_REAR: { target: "ST_CHECK_RM", actions: "markCheckRm" },
          CHECK_RM: { target: "ST_CHECK_RM", actions: "markCheckRm" },
          MOVE_OFF: {
            target: "ST_FAIL",
            actions: { type: "setViolation", params: { violation: "NO_SIGNAL" } }
          },
          "*": { guard: "isOrderEventExceptMoveOff", actions: ["applyVehicle", "markWrongOrder"] }
        }
      },
      ST_CHECK_RM: {
        on: {
          SIGNAL: [
            {
              target: "ST_SIGNAL_RIGHT",
              guard: ({ event }) => event.direction === "Right",
              actions: ["applyVehicle", "markSignal"]
            },
            {
              target: "ST_CHECK_RM",
              actions: ["applyVehicle", "markWrongOrder"]
            }
          ],
          MOVE_OFF: {
            target: "ST_FAIL",
            actions: { type: "setViolation", params: { violation: "NO_SIGNAL" } }
          },
          "*": { guard: "isOrderEventExceptMoveOff", actions: ["applyVehicle", "markWrongOrder"] }
        }
      },
      ST_SIGNAL_RIGHT: {
        on: {
          CHECK_DM_R_REAR: { target: "ST_CHECK_DM_R", actions: "markCheckDm" },
          CHECK_DM: {
            target: "ST_CHECK_DM_R",
            guard: ({ event }) => event.direction === "Right",
            actions: "markCheckDm"
          },
          MOVE_OFF: {
            target: "ST_FAIL",
            actions: { type: "setViolation", params: { violation: "NO_SIGNAL" } }
          },
          "*": { guard: "isOrderEventExceptMoveOff", actions: ["applyVehicle", "markWrongOrder"] }
        }
      },
      ST_CHECK_DM_R: {
        on: {
          CHECK_SH_R: { target: "ST_CLEAR_TO_MOVE", actions: "markCheckSh" },
          CHECK_SH: {
            target: "ST_CLEAR_TO_MOVE",
            guard: ({ event }) => event.direction === "Right",
            actions: "markCheckSh"
          },
          "*": { guard: "isOrderEvent", actions: ["applyVehicle", "markWrongOrder"] }
        }
      },
      ST_CLEAR_TO_MOVE: {
        on: {
          GEAR_SET: {
            target: "ST_CLEAR_TO_MOVE",
            actions: ["applyVehicle", "markWrongOrder"]
          },
          MOVE_OFF: [
            {
              target: "ST_FAIL",
              guard: ({ context }) => context.vehicle.turnSignal !== "Right",
              actions: { type: "setViolation", params: { violation: "NO_SIGNAL" } }
            },
            {
              target: "ST_FAIL",
              guard: ({ context }) => context.vehicle.gear !== "1",
              actions: { type: "setViolation", params: { violation: "GEAR_NOT_1" } }
            },
            {
              target: "ST_PB_DOWN",
              guard: ({ context }) => !(
                isFresh(input.clock.now(), context.checkRmAt, input.timing.W_confirm) &&
                isFresh(input.clock.now(), context.checkDmAt, input.timing.W_confirm) &&
                isFresh(input.clock.now(), context.checkShAt, input.timing.W_confirm)
              ),
              actions: [
                { type: "setViolation", params: { violation: "STALE_CHECKS" } },
                "resetChecks"
              ]
            },
            {
              target: "ST_CLEAR_TO_MOVE",
              guard: "signalPreTooSoon",
              actions: { type: "setViolation", params: { violation: "SIGNAL_TOO_SOON" } }
            },
            {
              target: "ST_MOVING",
              actions: ["applyVehicle", "markMoveOff"]
            }
          ]
        }
      },
      ST_MOVING: {
        always: { target: "ST_GOING_STRAIGHT" }
      },
      ST_GOING_STRAIGHT: {
        on: {
          ENTER_PARKING: { target: "ST_PARK_CHECK_RM" },
          BRAKE_SET: { target: "ST_PARK_CHECK_RM", guard: "brakePressed", actions: "applyVehicle" },
          BRAKE_TOGGLE: { target: "ST_PARK_CHECK_RM", actions: "applyVehicle" },
          ACCEL_TOGGLE: [
            { target: "ST_DONE_WAIT_SIGNAL_OFF", guard: "isSignalOn", actions: "applyVehicle" },
            { target: "ST_GOING_STRAIGHT", actions: "applyVehicle" }
          ]
        }
      },
      ST_DONE_WAIT_SIGNAL_OFF: {
        on: {
          SIGNAL_OFF: { target: "ST_GOING_STRAIGHT", actions: "applyVehicle" },
          TICK: [
            {
              target: "ST_DONE_WAIT_SIGNAL_OFF",
              guard: "signalOffLate",
              actions: [
                { type: "setViolation", params: { violation: "SIGNAL_OFF_LATE" } },
                "markSignalOffLateNotified"
              ]
            }
          ]
        }
      },
      ST_PARK_CHECK_RM: {
        on: {
          CHECK_RM_REAR: { target: "ST_PARK_SIGNAL_LEFT" },
          CHECK_RM: { target: "ST_PARK_SIGNAL_LEFT" }
        }
      },
      ST_PARK_SIGNAL_LEFT: {
        on: {
          SIGNAL: {
            target: "ST_PARK_CHECK_DM_L",
            guard: ({ event }) => event.direction === "Left",
            actions: "applyVehicle"
          }
        }
      },
      ST_PARK_CHECK_DM_L: {
        on: {
          CHECK_DM: {
            target: "ST_PARK_CHECK_SH_L",
            guard: ({ event }) => event.direction === "Left"
          }
        }
      },
      ST_PARK_CHECK_SH_L: {
        on: {
          CHECK_SH: {
            target: "ST_PARK_STEER_LEFT",
            guard: ({ event }) => event.direction === "Left"
          }
        }
      },
      ST_PARK_STEER_LEFT: {
        on: {
          STEER_START: {
            target: "ST_PARK_DECELERATE",
            guard: ({ event }) => event.direction === "Left",
            actions: "applyVehicle"
          }
        }
      },
      ST_PARK_DECELERATE: {
        always: { target: "ST_PARK_STOPPED", guard: "stoppedWithClutch" },
        on: {
          BRAKE_SET: { target: "ST_PARK_DECELERATE", actions: "applyVehicle" },
          BRAKE_TOGGLE: { target: "ST_PARK_DECELERATE", actions: "applyVehicle" },
          CLUTCH_SET: { target: "ST_PARK_DECELERATE", actions: "applyVehicle" }
        }
      },
      ST_PARK_STOPPED: {
        on: {
          GEAR_SET: [
            {
              target: "ST_PARK_GEAR_NEUTRAL",
              guard: ({ event, context }) => event.gear === "N" && context.vehicle.clutchLevel >= 1,
              actions: "applyVehicle"
            }
          ]
        }
      },
      ST_PARK_GEAR_NEUTRAL: {
        on: {
          PARK_BRAKE_UP: { target: "ST_PARK_BRAKE_UP" }
        }
      },
      ST_PARK_BRAKE_UP: {
        on: {
          ENGINE_STOP: { target: "ST_PARK_ENGINE_STOP", actions: "applyVehicle" }
        }
      },
      ST_PARK_ENGINE_STOP: {
        on: {
          GEAR_SET: [
            {
              target: "ST_PARK_GEAR_REVERSE",
              guard: ({ event, context }) => event.gear === "R" && context.vehicle.clutchLevel >= 1,
              actions: "applyVehicle"
            }
          ]
        }
      },
      ST_PARK_GEAR_REVERSE: {
        on: {
          SEAT_BACK: { target: "ST_PARK_SEAT_BACK" }
        }
      },
      ST_PARK_SEAT_BACK: {
        on: {
          CHECK_SH: {
            target: "ST_PARK_CHECK_REAR",
            guard: ({ event }) => event.direction === "Right"
          }
        }
      },
      ST_PARK_CHECK_REAR: {
        on: {
          EXIT_VEHICLE: { target: "ST_PARK_EXIT" }
        }
      },
      ST_PARK_EXIT: {
        on: {
          DOOR_CLOSE: { target: "ST_PARK_DONE" }
        }
      },
      ST_PARK_DONE: {
        type: "final"
      },
      ST_FAIL: {
        on: {
          RESET: { target: "ST_IDLE" }
        }
      }
    }
  });
