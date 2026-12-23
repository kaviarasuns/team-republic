import { describe, expect, it } from "vitest";
import { symbolKey } from "../src/symbol-key.ts";

describe("symbolKey", () => {
  it("matches the ways ECI prints one symbol", () => {
    expect(symbolKey("Rising Sun")).toBe(symbolKey("Rising sun"));
    expect(symbolKey("Auto- Rickshaw")).toBe("autorickshaw");
    expect(symbolKey("Bow & Arrow")).toBe(symbolKey("Bow and Arrow"));
  });
});
