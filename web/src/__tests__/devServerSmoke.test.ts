import { describe, expect, it } from "vitest";
import { createServer } from "vite";
import path from "node:path";

describe("dev server smoke", () => {
  it("serves index.html with title text", async () => {
    const server = await createServer({
      configFile: path.resolve(__dirname, "..", "..", "vite.config.ts"),
      root: path.resolve(__dirname, "..", ".."),
      server: { port: 0 }
    });
    await server.listen();
    const addr = server.httpServer?.address();
    if (!addr || typeof addr === "string") throw new Error("no address");
    const url = `http://localhost:${addr.port}/`;
    const res = await fetch(url);
    const text = await res.text();
    expect(res.status).toBe(200);
    expect(text).toContain("MT手順トレーナー Web");
    await server.close();
  });
});
