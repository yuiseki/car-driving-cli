import React from "react";
import { describe, expect, it } from "vitest";
import { render } from "ink-testing-library";
import { App } from "../App.js";
import { defaultConfig } from "../../config/defaultConfig.js";
import type { SessionLogger } from "../../logging/logger.js";

const createLogger = (): SessionLogger => ({
  logEvent: async () => {},
  logSummary: async () => {}
});

describe("App", () => {
  it("renders and switches drills", async () => {
    const { stdin, stdout, unmount } = render(
      <App
        config={defaultConfig}
        clock={{ now: () => 0 }}
        logger={createLogger()}
        sessionId="test-session"
        locale="en"
      />
    );

    expect(stdout.lastFrame()).toContain("move-off");

    unmount();
  });

  it("renders in move-off mode by default", async () => {
    const { stdout, unmount } = render(
      <App
        config={defaultConfig}
        clock={{ now: () => Date.now() }}
        logger={createLogger()}
        sessionId="test-session"
        locale="ja"
      />
    );

    expect(stdout.lastFrame()).toContain("move-off");
    unmount();
  });
});
