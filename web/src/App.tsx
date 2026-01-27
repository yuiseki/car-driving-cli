import React, { useEffect, useMemo, useState } from "react";
import { useMachine } from "@xstate/react";
import { createMoveOffMachine } from "@src/domain/moveOffMachine.js";
import type { Clock } from "@src/domain/clock.js";
import type { AppConfig } from "@src/config/schema.js";
import { makeT } from "@src/i18n/i18n.js";
import { getExpectedAction } from "@src/ui/expectedAction.js";
import { detectLocale as detectWebLocale, type WebLocale } from "./webLocale.js";
import { createWebKeyAdapter } from "./input/webKeyAdapter.js";
import { createSpeechController } from "./speech/speech.js";
import type { SessionLogger } from "@src/logging/logger.js";
import { formatResultMessage } from "@src/ui/resultFormatter.js";
import type { VehicleState } from "@src/domain/types.js";
import { useWindowWidth } from "./hooks/useWindowWidth.js";

type Props = {
  config: AppConfig;
  clock: Clock;
  locale: WebLocale;
  logger: SessionLogger;
  sessionId: string;
};

export const App: React.FC<Props> = ({ config, clock, locale: initialLocale, logger, sessionId }) => {
  const locale = initialLocale ?? detectWebLocale();
  const t = useMemo(() => makeT(locale), [locale]);

  const machine = useMemo(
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

  const [state, send] = useMachine(machine);

  const [speechEnabled, setSpeechEnabled] = useState(false);
  const [introPending, setIntroPending] = useState(true);
  const speech = useMemo(
    () =>
      createSpeechController({
        getNow: () => clock.now(),
        cooldownMs: 1200
      }),
    [clock]
  );

  useEffect(() => {
    speech.setEnabled(speechEnabled);
  }, [speech, speechEnabled]);

  const [lastInput, setLastInput] = useState<string>("");
  const [lastResult, setLastResult] = useState<string>("");
  const [lastInputType, setLastInputType] = useState<string>("");
  const expected = getExpectedAction(state.value, t, lastInputType, state.context.vehicle, state.context.lastViolation);
  const drillLabel = t("drillMoveOff");
  const expectedText = expected ? `${expected.label}${expected.hint ? ` (${expected.hint})` : ""}` : "-";
  const width = useWindowWidth();
  const compact = width !== null && width < 860;

  useEffect(() => {
    if (lastInputType === "MOVE_OFF" && state.value === "ST_GOING_STRAIGHT") {
      setLastResult(t("resultMoving"));
    } else if (state.context.lastViolation === "STALE_CHECKS") {
      setLastResult(t("resultStaleChecks"));
    }
  }, [lastInputType, state.context.lastViolation, state.value, t]);

  useEffect(() => {
    if (!expected?.label) return;
    speech.speak(expected.label, locale === "ja" ? "ja-JP" : "en-US", "expected");
  }, [expected?.label, locale, speech]);

  useEffect(() => {
    const adapter = createWebKeyAdapter({
      config,
      clock,
      onEvent: (event, raw) => {
        setLastInput(raw);
        setLastInputType(event.type);
        setLastResult(formatResultMessage(event, t));
        send(event);
        void logger.logEvent({
          timestamp: new Date(clock.now()).toISOString(),
          sessionId,
          drillId: "move-off",
          inputRaw: raw,
          event: event.type,
          accepted: true,
          stateBefore: String(state.value),
          stateAfter: String(state.value),
          vehicleSnapshot: state.context.vehicle
        });
      }
    });
    if (!introPending) {
      adapter.start();
      return () => adapter.stop();
    }
    return () => {};
  }, [clock, config, introPending, logger, send, sessionId, state.context.vehicle, state.value, t]);

  return (
    <div
      style={{
        fontFamily: "sans-serif",
        padding: compact ? "0.75rem" : "1rem",
        lineHeight: compact ? 1.4 : 1.6
      }}
    >

      {introPending ? (
        <div
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(0,0,0,0.55)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 9999,
            padding: "1.5rem"
          }}
        >
          <div
            style={{
              background: "#fff",
              color: "#111",
              borderRadius: "12px",
              padding: "1.5rem",
              maxWidth: "520px",
              width: "100%",
              boxShadow: "0 10px 30px rgba(0,0,0,0.25)"
            }}
            role="dialog"
            aria-modal="true"
            aria-label="開始設定"
          >
            <h2 style={{ marginTop: 0 }}>最初にお選びください</h2>
            <p>音声を再生するにはユーザー操作が必要です。どちらかを選んで開始してください。</p>
            <div style={{ display: "flex", gap: "0.75rem", flexWrap: "wrap", marginTop: "0.5rem" }}>
              <button
                onClick={() => {
                  setSpeechEnabled(true);
                  setIntroPending(false);
                }}
              >
                音声ONで開始
              </button>
              <button
                onClick={() => {
                  setSpeechEnabled(false);
                  setIntroPending(false);
                }}
              >
                スキップ（音声OFFのまま）
              </button>
            </div>
            <p style={{ marginTop: "0.75rem" }}>
              キー操作はプリフィックス方式です（例: g 1, . l, x f）。開始後に「次の期待操作」を読み上げます（音声ONのみ）。
            </p>
          </div>
        </div>
      ) : null}

      <section
        style={{
          marginTop: "1rem",
          display: "flex",
          gap: compact ? "1rem" : "2rem",
          flexWrap: "wrap",
          flexDirection: compact ? "column" : "row"
        }}
      >
        <div>
          <div>
            <strong>{t("state")} {formatStateValue(state.value, t)}</strong>
          </div>
          <div style={{marginLeft: "1rem"}}>

          <div>
            {t("lastInput")} {lastInput || "-"}
          </div>
          <div>
            {t("lastResult")} {lastResult || "-"}
          </div>
          <div>
            {t("expected")} {expectedText}
          </div>
          {state.context.lastViolation ? <div>violation: {state.context.lastViolation}</div> : null}
          </div>
        </div>
        <div style={{ marginLeft: compact ? 0 : "auto" }}>
          <div style={{ textAlign: "left" }}><strong>{t("vehicle")}</strong></div>
          <div style={{ textAlign: "left", marginLeft: "1rem" }}>
            <VehicleView vehicle={state.context.vehicle} t={t} />
          </div>
        </div>
      </section>

      <section style={{ marginTop: "1rem" }}>
        {compact ? <div>{t("keysCompact")}</div> : <KeyHints t={t} wide={!compact && width !== null && width >= 120} />}
      </section>

      <footer
        style={{
          marginTop: "1rem",
          padding: "0.5rem",
          border: "1px solid #ccc",
          fontSize: compact ? "0.9rem" : "1rem"
        }}
      >
        {drillLabel} | {formatStateValue(state.value, t)} | next: {expectedText} | last: {lastInput || "-"}
      </footer>
    </div>
  );
};

const formatSignal = (
  signal: VehicleState["turnSignal"],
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
  steer: VehicleState["steerIntent"],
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

const VehicleView: React.FC<{
  vehicle: VehicleState;
  t: (key: Parameters<ReturnType<typeof makeT>>[0], vars?: Record<string, string>) => string;
}> = ({ vehicle, t }) => (
  <div>
    <div>
      {t("speed")} {vehicle.speed}
    </div>
    <div>
      {t("gear")} {vehicle.gear}
    </div>
    <div>
      {t("engine")} {vehicle.engine === "Running" ? t("engineRunning") : t("engineStalled")}
    </div>
    <div>
      {t("signal")} {formatSignal(vehicle.turnSignal, t)}
    </div>
    <div>
      {t("steer")} {formatSteer(vehicle.steerIntent, t)}
    </div>
  </div>
);

type KeyHintEntry = {
  main: string;
  help?: string;
  indent?: boolean;
};

const buildKeyHintEntries = (
  t: (key: Parameters<ReturnType<typeof makeT>>[0], vars?: Record<string, string>) => string
): KeyHintEntry[] => [
  { main: t("steerKeys"), help: t("steerKeysHelp") },
  { main: t("clutchKeys"), help: t("clutchKeysHelp") },
  { main: t("brakePedalKeys"), help: t("brakePedalKeysHelp") },
  { main: t("accelPedalKeys"), help: t("accelPedalKeysHelp") },
  { main: t("parkingBrakeKeys"), help: t("parkingBrakeKeysHelp") },
  { main: t("gearKeys"), help: t("gearKeysHelp") },
  { main: t("mirrorKeys"), help: t("mirrorKeysHelp") },
  { main: t("shoulderKeys"), help: t("shoulderKeysHelp") },
  { main: t("signalKeys"), help: t("signalKeysHelp") },
  { main: t("engineKeys"), help: t("engineKeysHelp") },
  { main: t("moveOffKeys1") },
  { main: t("moveOffKeys2"), indent: true },
  { main: t("moveOffKeys3"), indent: true },
  { main: t("moveOffKeys4"), indent: true },
  { main: t("parkKeys1") },
  { main: t("parkKeys2"), indent: true }
];

export const KeyHints: React.FC<{
  t: (key: Parameters<ReturnType<typeof makeT>>[0], vars?: Record<string, string>) => string;
  compact?: boolean;
  wide?: boolean;
}> = ({ t, compact, wide }) => {
  if (wide) {
    return (
      <div style={{ fontSize: "1rem", lineHeight: 1.6 }}>
        <div style={{ display: "flex", justifyContent: "center" }}>
          <div style={{ textAlign: "left" }}>
            <strong>{t("keysGroupEyes")}</strong>
            <div>{t("mirrorKeys")}</div>
            <div style={{ marginLeft: "1rem", color: "#444" }}>{t("mirrorKeysHelp")}</div>
            <div>{t("shoulderKeys")}</div>
            <div style={{ marginLeft: "1rem", color: "#444" }}>{t("shoulderKeysHelp")}</div>
          </div>
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", marginTop: "0.75rem" }}>
          <div style={{ textAlign: "left", minWidth: "18rem" }}>
            <strong>{t("keysGroupLeftHand")}</strong>
            <div>{t("gearKeys")}</div>
            <div style={{ marginLeft: "1rem", color: "#444" }}>{t("gearKeysHelp")}</div>
            <div>{t("parkingBrakeKeys")}</div>
            <div style={{ marginLeft: "1rem", color: "#444" }}>{t("parkingBrakeKeysHelp")}</div>
            <div>{t("engineKeys")}</div>
            <div style={{ marginLeft: "1rem", color: "#444" }}>{t("engineKeysHelp")}</div>
          </div>
          <div style={{ textAlign: "left" }}>
            <strong>{t("keysGroupRightHand")}</strong>
            <div>{t("signalKeys")}</div>
            <div style={{ marginLeft: "1rem", color: "#444" }}>{t("signalKeysHelp")}</div>
          </div>
        </div>
        <div style={{ display: "flex", justifyContent: "center", marginTop: "0.75rem" }}>
          <div style={{ textAlign: "left" }}>
            <strong>{t("keysGroupFeet")}</strong>
            <div>{t("clutchKeys")}</div>
            <div style={{ marginLeft: "1rem", color: "#444" }}>{t("clutchKeysHelp")}</div>
            <div>{t("brakePedalKeys")}</div>
            <div style={{ marginLeft: "1rem", color: "#444" }}>{t("brakePedalKeysHelp")}</div>
            <div>{t("accelPedalKeys")}</div>
            <div style={{ marginLeft: "1rem", color: "#444" }}>{t("accelPedalKeysHelp")}</div>
          </div>
        </div>
        <div style={{ display: "flex", justifyContent: "center", marginTop: "0.75rem" }}>
          <div style={{ textAlign: "left" }}>
            <strong>{t("keysGroupOther")}</strong>
            <div>{t("steerKeys")}</div>
            <div style={{ marginLeft: "1rem", color: "#444" }}>{t("steerKeysHelp")}</div>
          </div>
        </div>
      </div>
    );
  }

  const entries = buildKeyHintEntries(t);
  return (
    <ul
      style={{
        listStyle: "none",
        paddingLeft: 0,
        margin: 0,
        fontSize: compact ? "0.9rem" : "1rem",
        lineHeight: compact ? 1.4 : 1.6
      }}
    >
      {entries.map((entry, idx) => (
        <li key={idx} style={{ marginBottom: "0.35rem", marginLeft: entry.indent ? "1.5rem" : 0 }}>
          <div>
            {entry.indent ? <span>{entry.main}</span> : <strong>{entry.main}</strong>}
          </div>
          {entry.help ? <div style={{ marginLeft: "1.5rem", color: "#444" }}>{entry.help}</div> : null}
        </li>
      ))}
    </ul>
  );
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
    case "ST_PARK_CHECK_RM":
      return t("stateParkCheckRm");
    case "ST_PARK_SIGNAL_LEFT":
      return t("stateParkSignalLeft");
    case "ST_PARK_CHECK_DM_L":
      return t("stateParkCheckDmLeft");
    case "ST_PARK_CHECK_SH_L":
      return t("stateParkCheckShLeft");
    case "ST_PARK_STEER_LEFT":
      return t("stateParkSteerLeft");
    case "ST_PARK_DECELERATE":
      return t("stateParkDecelerate");
    case "ST_PARK_STOPPED":
      return t("stateParkStopped");
    case "ST_PARK_GEAR_NEUTRAL":
      return t("stateParkGearNeutral");
    case "ST_PARK_BRAKE_UP":
      return t("stateParkBrakeUp");
    case "ST_PARK_ENGINE_STOP":
      return t("stateParkEngineStop");
    case "ST_PARK_GEAR_REVERSE":
      return t("stateParkGearReverse");
    case "ST_PARK_SEAT_BACK":
      return t("stateParkSeatBack");
    case "ST_PARK_CHECK_REAR":
      return t("stateParkCheckRear");
    case "ST_PARK_EXIT":
      return t("stateParkExit");
    case "ST_PARK_DONE":
      return t("stateParkDone");
    case "ST_FAIL":
      return t("stateFail");
    default:
      return value;
  }
};
