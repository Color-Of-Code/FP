import { describe, expect, it } from "vitest";
import { checkTitle, errorMessage } from "./diagnostics.ts";

describe("diagram diagnostics", () => {
  it("returns pure title and budget diagnostics", () => {
    expect(checkTitle(undefined)).toEqual(["view documentation must provide a title"]);
    expect(checkTitle("Expected")).toEqual([]);
  });

  it("normalizes unknown errors", () => {
    expect(errorMessage(new Error("read failed"))).toBe("read failed");
    expect(errorMessage("parse failed")).toBe("parse failed");
  });
});
