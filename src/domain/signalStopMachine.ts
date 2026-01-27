import { setup, assign } from "xstate";
import type { Clock } from "./clock.js";
import type { InputEvent, ViolationCode, VehicleState } from "./types.js";
import { applyVehicleInput, initialVehicleState } from "./vehicle.js";

export type SignalStopContext = {
  lastViolation?: ViolationCode;
  vehicle: VehicleState;
};

export type SignalStopInput = {
  clock: Clock;
};

export type SignalStopEvent = InputEvent | { type: "RESET"; vehicle?: VehicleState };

export const createSignalStopMachine = (_input: SignalStopInput) =>
  setup({
    types: {
      context: {} as SignalStopContext,
      events: {} as SignalStopEvent
    },
    actions: {
      applyVehicle: assign({
        vehicle: ({ context, event }) =>
          event.type === "RESET" ? context.vehicle : applyVehicleInput(context.vehicle, event)
      }),
      setViolation: assign({
        lastViolation: (_, { violation }: { violation: ViolationCode }) => violation
      })
    },
    guards: {
      clutchPressed: ({ context }) => context.vehicle.clutchLevel >= 1,
      startable: ({ context }) => context.vehicle.clutchLevel >= 1 && context.vehicle.brakeLevel >= 1
    }
  }).createMachine({
    id: "signal-stop",
    initial: "SG_APPROACH",
    context: {
      vehicle: initialVehicleState
    },
    on: {
      RESET: {
        target: ".SG_APPROACH",
        actions: assign({
          vehicle: ({ event, context }) => (event.type === "RESET" ? event.vehicle ?? context.vehicle : context.vehicle)
        })
      },
      CLUTCH_SET: { actions: "applyVehicle" },
      BRAKE_SET: { actions: "applyVehicle" }
    },
    states: {
      SG_APPROACH: {
        on: {
          BRAKE_SET: [
            { target: "SG_STOPPED", guard: ({ event }) => event.level >= 1, actions: "applyVehicle" },
            { target: "SG_APPROACH", actions: "applyVehicle" }
          ],
          ACCEL_SET: [
            { target: "SG_APPROACH", guard: ({ event }) => event.level >= 1, actions: "applyVehicle" },
            { target: "SG_APPROACH", actions: "applyVehicle" }
          ]
        }
      },
      SG_STOPPED: {
        on: {
          GEAR_SET: [
            { target: "SG_STOPPED", guard: "clutchPressed", actions: "applyVehicle" },
            { target: "SG_STOPPED" }
          ],
          ACCEL_SET: [
            {
              target: "SG_GO",
              guard: ({ context, event }) => context.vehicle.gear === "1" && event.level >= 1,
              actions: "applyVehicle"
            },
            {
              target: "SG_STALL_RECOVER_STEP1",
              actions: [
                "applyVehicle",
                { type: "setViolation", params: { violation: "GEAR_NOT_1" } }
              ]
            }
          ]
        }
      },
      SG_GO: {
        on: {
          BRAKE_SET: [
            { target: "SG_STOPPED", guard: ({ event }) => event.level >= 1, actions: "applyVehicle" },
            { target: "SG_GO", actions: "applyVehicle" }
          ],
          ACCEL_SET: [
            { target: "SG_GO", guard: ({ event }) => event.level >= 1, actions: "applyVehicle" },
            { target: "SG_GO", actions: "applyVehicle" }
          ],
          GEAR_SET: [
            { target: "SG_GO", guard: "clutchPressed", actions: "applyVehicle" },
            { target: "SG_GO" }
          ]
        }
      },
      SG_STALL_RECOVER_STEP1: {
        on: {
          GEAR_SET: [
            {
              target: "SG_STALL_RECOVER_STEP2",
              guard: ({ event, context }) => event.gear === "N" && context.vehicle.clutchLevel >= 1,
              actions: "applyVehicle"
            },
            {
              target: "SG_STALL_RECOVER_STEP1",
              actions: ["applyVehicle", { type: "setViolation", params: { violation: "RECOVERY_ORDER" } }]
            }
          ],
          ENGINE_START: {
            target: "SG_STALL_RECOVER_STEP1",
            actions: ["applyVehicle", { type: "setViolation", params: { violation: "RECOVERY_ORDER" } }]
          }
        }
      },
      SG_STALL_RECOVER_STEP2: {
        on: {
          ENGINE_START: [
            { target: "SG_STALL_RECOVER_STEP3", guard: "startable", actions: "applyVehicle" },
            { target: "SG_STALL_RECOVER_STEP2", actions: ["applyVehicle", { type: "setViolation", params: { violation: "RECOVERY_ORDER" } }] }
          ],
          GEAR_SET: {
            target: "SG_STALL_RECOVER_STEP2",
            actions: ["applyVehicle", { type: "setViolation", params: { violation: "RECOVERY_ORDER" } }]
          }
        }
      },
      SG_STALL_RECOVER_STEP3: {
        on: {
          GEAR_SET: [
            {
              target: "SG_GO",
              guard: ({ event, context }) => event.gear === "1" && context.vehicle.clutchLevel >= 1,
              actions: "applyVehicle"
            },
            {
              target: "SG_STALL_RECOVER_STEP3",
              actions: ["applyVehicle", { type: "setViolation", params: { violation: "RECOVERY_ORDER" } }]
            }
          ],
          ENGINE_START: {
            target: "SG_STALL_RECOVER_STEP3",
            actions: ["applyVehicle", { type: "setViolation", params: { violation: "RECOVERY_ORDER" } }]
          }
        }
      }
    }
  });
