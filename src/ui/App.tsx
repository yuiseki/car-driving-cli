import React, { useEffect, useMemo, useRef, useState } from "react";
import { Box, Text, useApp, useInput, useStdout } from "ink";
import stringWidth from "string-width";
import { useMachine } from "@xstate/react";
import type { AppConfig } from "../config/schema.js";
import type { Clock } from "../domain/clock.js";
import type { DrillId, InputEvent } from "../domain/types.js";
import { createLaneChangeMachine } from "../domain/laneChangeMachine.js";
import { createSignalStopMachine } from "../domain/signalStopMachine.js";
import { createMoveOffMachine } from "../domain/moveOffMachine.js";
import { resolveKeymap } from "../input/keymap.js";
import { PrefixInterpreter } from "../input/prefixInterpreter.js";
import type { SessionLogger } from "../logging/logger.js";
import type { Locale } from "../i18n/locale.js";
import { makeT } from "../i18n/i18n.js";
import { getExpectedAction } from "./expectedAction.js";
import type { VehicleState, ViolationCode } from "../domain/types.js";
import { getAutoTransitionDelayMs, pickNextDrill } from "./autoTransition.js";

export type AppProps = {
  config: AppConfig;
  clock: Clock;
  logger: SessionLogger;
  sessionId: string;
  locale: Locale;
};

const formatStateValue = (
  value: unknown,
  t: (key: Parameters<ReturnType<typeof makeT>>[0], vars?: Record<string, string>) => string
) => {
  if (typeof value !== "string") return JSON.stringify(value);
  switch (value) {
    case "ST_IDLE":
      return t("stateIdle");
    case "ST_DOOR_CLOSED":
      return t("stateDoorClosed");
    case "ST_SEAT_ADJUSTED":
      return t("stateSeatAdjusted");
    case "ST_RM_ADJUSTED":
      return t("stateRmAdjusted");
    case "ST_BELT_ON":
      return t("stateBeltOn");
    case "ST_PEDALS_DEPRESSED":
      return t("statePedalsDepressed");
    case "ST_GEAR_NEUTRAL":
      return t("stateGearNeutral");
    case "ST_ENGINE_RUNNING":
      return t("stateEngineRunning");
    case "ST_DM_ADJUSTED":
      return t("stateDmAdjusted");
    case "ST_GEAR_1":
      return t("stateGear1");
    case "ST_PB_DOWN":
      return t("statePbDown");
    case "ST_CHECK_RM":
      return t("stateCheckRm");
    case "ST_SIGNAL_RIGHT":
      return t("stateSignalRight");
    case "ST_CHECK_DM_R":
      return t("stateCheckDmRight");
    case "ST_CLEAR_TO_MOVE":
      return t("stateClearToMove");
    case "ST_DONE_WAIT_SIGNAL_OFF":
      return t("stateDoneWaitSignalOff");
    case "ST_GOING_STRAIGHT":
      return t("stateGoingStraight");
    case "ST_FAIL":
      return t("stateFail");
    default:
      return value;
  }
};

export const App: React.FC<AppProps> = ({ config, clock, logger, sessionId, locale }) => {
  const { exit } = useApp();
  const [drillId, setDrillId] = useState<DrillId>("move-off");
  const [lastInput, setLastInput] = useState<string>("");
  const [lastInputType, setLastInputType] = useState<string>("");
  const [lastResult, setLastResult] = useState<string>("");
  const [showHelp, setShowHelp] = useState(false);
  const [pendingPrefix, setPendingPrefix] = useState<string | null>(null);
  const { stdout } = useStdout();
  const [dimensions, setDimensions] = useState(() => ({
    columns: stdout.columns,
    rows: stdout.rows
  }));

  useEffect(() => {
    const handleResize = () => {
      setDimensions({ columns: stdout.columns, rows: stdout.rows });
    };

    stdout.on("resize", handleResize);
    handleResize();

    return () => {
      stdout.off("resize", handleResize);
    };
  }, [stdout]);
  const t = useMemo(() => makeT(locale), [locale]);

  const keymap = useMemo(() => resolveKeymap(config), [config]);
  const interpreterRef = useRef<PrefixInterpreter | null>(null);
  const prefixHints = useMemo(() => buildPrefixHints(config), [config]);
  const autoTransitionTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const autoTransitionEligibleRef = useRef(false);

  if (!interpreterRef.current) {
    interpreterRef.current = new PrefixInterpreter({
      keymap,
      prefixTimeoutMs: config.timing.prefixTimeoutMs,
      clock,
      onTimeout: (sequence) => {
        setLastResult(
          `${t("prefixTimeout", { sequence })} (${t("prefixTimeoutHelp", { ms: String(config.timing.prefixTimeoutMs) })})`
        );
        setPendingPrefix(null);
      }
    });
  }

  const laneMachine = useMemo(
    () =>
      createLaneChangeMachine({
        clock,
        timing: {
          W_rm: config.timing.W_rm,
          W_dm: config.timing.W_dm,
          W_sh: config.timing.W_sh,
          W_signal_pre: config.timing.W_signal_pre,
          W_signal_max: config.timing.W_signal_max,
          W_complete_off: config.timing.W_complete_off
        }
      }),
    [clock, config]
  );

  const signalMachine = useMemo(() => createSignalStopMachine({ clock }), [clock]);
  const moveOffMachine = useMemo(
    () =>
      createMoveOffMachine({
        clock,
        timing: {
          W_confirm: config.timing.W_confirm,
          W_signal_pre: config.timing.W_signal_pre,
          W_signal_off_after_move: config.timing.W_signal_off_after_move
        }
      }),
    [clock, config]
  );

  const [laneState, laneSend] = useMachine(laneMachine);
  const [signalState, signalSend] = useMachine(signalMachine);
  const [moveOffState, moveOffSend] = useMachine(moveOffMachine);

  const activeState =
    drillId === "lane-change" ? laneState : drillId === "signal-stop" ? signalState : moveOffState;
  const send =
    drillId === "lane-change" ? laneSend : drillId === "signal-stop" ? signalSend : moveOffSend;

  useEffect(() => {
    const eligible = drillId === "move-off" && moveOffState.value === "ST_GOING_STRAIGHT";
    autoTransitionEligibleRef.current = eligible;

    if (!eligible && autoTransitionTimeoutRef.current) {
      clearTimeout(autoTransitionTimeoutRef.current);
      autoTransitionTimeoutRef.current = null;
      return;
    }

    if (eligible && !autoTransitionTimeoutRef.current) {
      const delayMs = getAutoTransitionDelayMs();
      autoTransitionTimeoutRef.current = setTimeout(() => {
        autoTransitionTimeoutRef.current = null;
        if (!autoTransitionEligibleRef.current) return;
        const nextDrill = pickNextDrill();
        setDrillId(nextDrill);
        if (nextDrill === "lane-change") {
          laneSend({ type: "RESET", vehicle: moveOffState.context.vehicle });
        } else {
          signalSend({ type: "RESET", vehicle: moveOffState.context.vehicle });
        }
        setLastResult(t("autoTransition", { drill: getDrillLabel(nextDrill, t) }));
      }, delayMs);
    }

    return () => {
      if (autoTransitionTimeoutRef.current) {
        clearTimeout(autoTransitionTimeoutRef.current);
        autoTransitionTimeoutRef.current = null;
      }
    };
  }, [drillId, laneSend, moveOffState.context.vehicle, moveOffState.value, signalSend, t]);

  useEffect(() => {
    if (drillId !== "lane-change") return;
    if (laneState.value !== "LC_NEED_RM") return;
    if (lastInputType !== "SIGNAL_OFF") return;
    setDrillId("move-off");
    setLastResult(t("resultMoving"));
  }, [drillId, laneState.value, lastInputType, t]);

  useEffect(() => {
    if (lastInputType !== "MOVE_OFF") return;
    if (activeState.value === "ST_GOING_STRAIGHT") {
      setLastResult(t("resultMoving"));
      return;
    }
    if (activeState.context.lastViolation === "STALE_CHECKS") {
      setLastResult(t("resultStaleChecks"));
    }
  }, [activeState.value, activeState.context.lastViolation, lastInputType, t]);

  useInput((input, key) => {
    if (key.ctrl && input === "c") {
      exit();
      return;
    }

    if (input === "q") {
      exit();
      return;
    }

    if (input === "?") {
      setShowHelp((current) => !current);
      return;
    }

    const normalized = normalizeInput(input);
    const interpreter = interpreterRef.current;
    if (!interpreter) return;

    const result = interpreter.feed(normalized);
    setLastInput(result.sequence ?? normalized);
    setPendingPrefix(interpreter.getPendingPrefix());

    if (result.event) {
      const event = result.event as InputEvent;
      send(event);
      setLastResult(formatResultMessage(event, t));
      setLastInputType(event.type);
      setPendingPrefix(null);
      void logger.logEvent({
        timestamp: new Date(clock.now()).toISOString(),
        sessionId,
        drillId,
        inputRaw: normalized,
        event: event.type,
        accepted: true,
        stateBefore: formatStateValue(activeState.value, t),
        stateAfter: formatStateValue(activeState.value, t),
        vehicleSnapshot: activeState.context.vehicle
      });
      return;
    }

    if (result.error) {
      setLastResult(t("ignored", { reason: result.error }));
      setPendingPrefix(interpreter.getPendingPrefix());
      void logger.logEvent({
        timestamp: new Date(clock.now()).toISOString(),
        sessionId,
        drillId,
        inputRaw: normalized,
        accepted: false,
        stateBefore: formatStateValue(activeState.value, t),
        stateAfter: formatStateValue(activeState.value, t),
        vehicleSnapshot: activeState.context.vehicle
      });
    }
  });

  const showHints = showHelp || pendingPrefix === null || (dimensions.rows ?? 0) >= 28;

  const layoutWidth = Math.min(dimensions.columns ?? 100, 100);
  const contentWidth = Math.max(layoutWidth - 2, 1);

  return (
    <Box
      flexDirection="column"
      padding={1}
      width={layoutWidth}
      height={dimensions.rows ?? undefined}
    >
      <Text>{t("appTitle", { drillId, shortcuts: t("shortcuts") })}</Text>
      <Box marginTop={1}>
        <Box flexDirection="column" flexGrow={1} flexShrink={1} minWidth={48}>
          <Text>
            {t("state")} {formatStateValue(activeState.value, t)}
          </Text>
          <Text>
            {t("lastInput")} {lastInput || "-"}
          </Text>
          <Text>
            {t("lastResult")} {lastResult || "-"}
          </Text>
          <Text>
            {t("expected")}{" "}
            {formatExpected(
              activeState.value,
              t,
              lastInputType,
              activeState.context.vehicle,
              activeState.context.lastViolation
            )}
          </Text>
        </Box>
        <Box flexDirection="column" marginLeft={4} minWidth={20}>
          <Text>{t("vehicle")}</Text>
          <Text>
            {t("speed")} {activeState.context.vehicle.speed}
          </Text>
          <Text>
            {t("gear")} {activeState.context.vehicle.gear}
          </Text>
          <Text>
            {t("engine")} {formatEngine(activeState.context.vehicle.engine, t)}
          </Text>
          <Text>
            {t("signal")} {formatSignal(activeState.context.vehicle.turnSignal, t)}
          </Text>
          <Text>
            {t("steer")} {formatSteer(activeState.context.vehicle.steerIntent, t)}
          </Text>
        </Box>
      </Box>
      <Box flexDirection="column" flexGrow={1} />
      {showHints ? (
        <Box marginTop={1} flexDirection="column">
          <Text>
            {t("keysTitle", {
              prefix: pendingPrefix ? t("prefixLabel", { prefix: pendingPrefix }) : ""
            })}
          </Text>
          <Text> {t("steerKeys")}</Text>
          <Text> {t("steerKeysHelp")}</Text>
          <Text> {t("brakeKeys")}</Text>
          <Text> {t("brakeKeysHelp")}</Text>
          <Text> {t("gearKeys")}</Text>
          <Text> {t("gearKeysHelp")}</Text>
          <Text> {t("mirrorKeys")}</Text>
          <Text> {t("mirrorKeysHelp")}</Text>
          <Text> {t("shoulderKeys")}</Text>
          <Text> {t("shoulderKeysHelp")}</Text>
          <Text> {t("signalKeys")}</Text>
          <Text> {t("signalKeysHelp")}</Text>
          <Text> {t("engineKeys")}</Text>
          <Text> {t("engineKeysHelp")}</Text>
          {pendingPrefix ? (
            <Text>
              {t("awaitingPrefix")} {pendingPrefix} → {t("nextKeys")}: {prefixHints[pendingPrefix] ?? "-"}
            </Text>
          ) : null}
          {drillId === "move-off" ? (
            <>
              <Text> {t("moveOffKeys1")}</Text>
              <Text> {t("moveOffKeys2")}</Text>
              <Text> {t("moveOffKeys3")}</Text>
              <Text> {t("moveOffKeys4")}</Text>
            </>
          ) : null}
        </Box>
      ) : null}
      <Box marginTop={1}>
        <Text inverse>
          {buildStatusLine({
            width: contentWidth,
            drillLabel: getDrillLabel(drillId, t),
            stateLabel: formatStateValue(activeState.value, t),
            expected: formatExpected(
              activeState.value,
              t,
              lastInputType,
              activeState.context.vehicle,
              activeState.context.lastViolation
            ),
            pendingPrefix,
            lastInput
          })}
        </Text>
      </Box>
    </Box>
  );
};

const normalizeInput = (input: string) => {
  if (input === "\t") return "tab";
  if (input === " ") return "space";
  return input.toLowerCase();
};

const buildPrefixHints = (config: AppConfig) => {
  const map: Record<string, string[]> = {};
  for (const sequence of Object.keys(config.keymap)) {
    const [prefix, suffix] = sequence.split(" ");
    if (!suffix) continue;
    if (!map[prefix]) map[prefix] = [];
    map[prefix].push(suffix);
  }
  const joined: Record<string, string> = {};
  for (const [prefix, suffixes] of Object.entries(map)) {
    joined[prefix] = Array.from(new Set(suffixes)).join("/");
  }
  return joined;
};

const formatEngine = (
  engine: "Running" | "Stalled",
  t: (key: Parameters<ReturnType<typeof makeT>>[0], vars?: Record<string, string>) => string
) => {
  return engine === "Running" ? t("engineRunning") : t("engineStalled");
};

const formatSignal = (
  signal: "Off" | "Left" | "Right" | "Hazard",
  t: (key: Parameters<ReturnType<typeof makeT>>[0], vars?: Record<string, string>) => string
) => {
  switch (signal) {
    case "Left":
      return t("signalLeft");
    case "Right":
      return t("signalRight");
    case "Hazard":
      return t("signalHazard");
    default:
      return t("signalOff");
  }
};

const formatSteer = (
  steer: "Straight" | "Left" | "Right",
  t: (key: Parameters<ReturnType<typeof makeT>>[0], vars?: Record<string, string>) => string
) => {
  switch (steer) {
    case "Left":
      return t("steerLeft");
    case "Right":
      return t("steerRight");
    default:
      return t("steerStraight");
  }
};

const formatExpected = (
  stateValue: unknown,
  t: (key: Parameters<ReturnType<typeof makeT>>[0], vars?: Record<string, string>) => string,
  lastInputType?: string,
  vehicle?: VehicleState,
  lastViolation?: ViolationCode
) => {
  const expected = getExpectedAction(stateValue, t, lastInputType, vehicle, lastViolation);
  if (!expected) return "-";
  if (expected.hint) {
    return `${expected.label} (${expected.hint})`;
  }
  return expected.label;
};

const getDrillLabel = (
  drillId: DrillId,
  t: (key: Parameters<ReturnType<typeof makeT>>[0], vars?: Record<string, string>) => string
) => {
  switch (drillId) {
    case "lane-change":
      return t("drillLaneChange");
    case "signal-stop":
      return t("drillSignalStop");
    default:
      return t("drillMoveOff");
  }
};

const buildStatusLine = ({
  width,
  drillLabel,
  stateLabel,
  expected,
  pendingPrefix,
  lastInput
}: {
  width: number;
  drillLabel: string;
  stateLabel: string;
  expected: string;
  pendingPrefix: string | null;
  lastInput: string;
}) => {
  const left = ` ${drillLabel} | ${stateLabel} `;
  const middle = expected ? ` ${expected} ` : " - ";
  const right = pendingPrefix ? ` prefix:${pendingPrefix} ` : ` last:${lastInput || "-"} `;

  const leftWidth = stringWidth(left);
  const rightWidth = stringWidth(right);
  const available = Math.max(width - leftWidth - rightWidth, 0);
  const trimmedMiddle = truncateToWidth(middle, available);
  const line = left + trimmedMiddle + right;

  return truncateToWidth(line, width);
};

const truncateToWidth = (value: string, maxWidth: number) => {
  if (maxWidth <= 0) return "";
  if (stringWidth(value) <= maxWidth) return value;

  let result = "";
  let width = 0;
  for (const char of value) {
    const charWidth = stringWidth(char);
    if (width + charWidth >= maxWidth) {
      return result + "…";
    }
    result += char;
    width += charWidth;
  }
  return result;
};

const formatResultMessage = (
  event: InputEvent,
  t: (key: Parameters<ReturnType<typeof makeT>>[0], vars?: Record<string, string>) => string
) => {
  switch (event.type) {
    case "DOOR_CLOSE":
      return t("resultDoorClose");
    case "SEAT_ADJUST":
      return t("resultSeatAdjust");
    case "RM_ADJUST":
      return t("resultRmAdjust");
    case "BELT_ON":
      return t("resultBeltOn");
    case "PEDALS_DEPRESS":
      return t("resultPedalsDepress");
    case "GEAR_SET":
      return t("resultGearSet", { gear: event.gear });
    case "ENGINE_START":
      return t("resultEngineStart");
    case "ENGINE_STOP":
      return t("resultEngineStop");
    case "DM_ADJUST":
      return t("resultDmAdjust");
    case "PARK_BRAKE_DOWN":
      return t("resultParkBrakeDown");
    case "CHECK_RM_REAR":
      return t("resultCheckRmRear");
    case "SIGNAL":
      return event.direction === "Left" ? t("resultSignalLeft") : t("resultSignalRight");
    case "SIGNAL_OFF":
      return t("resultSignalOff");
    case "CHECK_DM_R_REAR":
      return t("resultCheckDmRightRear");
    case "CHECK_SH_R":
      return t("resultCheckShRightRear");
    case "MOVE_OFF":
      return t("resultMoveOff");
    case "CHECK_RM":
      return t("resultCheckRm");
    case "CHECK_DM":
      return event.direction === "Left" ? t("resultCheckDmLeft") : t("resultCheckDmRight");
    case "CHECK_SH":
      return event.direction === "Left" ? t("resultCheckShLeft") : t("resultCheckShRight");
    case "STEER_START":
      return event.direction === "Left" ? t("resultSteerLeft") : t("resultSteerRight");
    case "STEER_END":
      return t("resultSteerEnd");
    case "BRAKE_TOGGLE":
      return t("resultBrakeToggle");
    case "ACCEL_TOGGLE":
      return t("resultAccelToggle");
    default:
      return t("accepted", { event: event.type });
  }
};
