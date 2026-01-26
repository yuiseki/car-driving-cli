import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { KeyHints } from "../App.js";

const fakeT = (key: string) => key;

describe("KeyHints snapshot", () => {
  it("matches snapshot structure", () => {
    const html = renderToStaticMarkup(<KeyHints t={fakeT} />);
    expect(html).toMatchSnapshot();
  });
});
