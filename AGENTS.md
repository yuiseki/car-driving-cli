# AGENTS

## Project Overview
- **Purpose**: TUI trainer for manual-transmission driving procedures (lane change, signal stop, move off).
- **Core stack**: Ink (TUI), XState v5 (state machines), Vitest (tests), TypeScript.

## Quick Start
```bash
npm install
npm run dev
```

## Required Checks (must pass)
- `npm run lint`
- `npm run test`

These are mandatory for task completion.

## Commit Policy
- You may commit without user confirmation only when both `npm run lint` and `npm run test` pass.
- For UI changes, user feedback is required before committing.

## Project Structure
- `src/domain/` XState machines and domain logic
- `src/ui/` Ink components
- `src/input/` Keymap and input interpreter
- `src/logging/` JSONL logging
- `src/storage/` Data paths
- `docs/` PRD and ADRs

## Testing Notes
- XState v5 tests: actor-based (`createActor` + `getSnapshot()`)
- Time-based tests: use Vitest fake timers or manual clock (`createManualClock`)
- Ink UI tests: `ink-testing-library` (render + stdin.write + stdout.lastFrame)
- テストは **すべての場合について網羅的に** 書くこと。

## Working Notes
- `signal-stop` is **赤信号停止** (not 一時停止). UI labels should show: 発進 / 進路変更 / 赤信号停止.
- After move-off reaches `ST_GOING_STRAIGHT`, app auto-transitions in 2–8s to a random drill (`lane-change` or `signal-stop`).
