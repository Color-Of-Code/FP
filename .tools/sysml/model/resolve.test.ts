import { describe, expect, it } from "vitest";
import type { ViewUsage } from "./ast.ts";
import { diagramTypeOf } from "./resolve.ts";

const view = (overrides: Partial<ViewUsage>): ViewUsage => ({
  id: "diagram",
  packageName: "Example",
  viewType: "FpActivityView",
  rendering: "fpActivityDiagram",
  ...overrides,
});

describe("diagramTypeOf", () => {
  it("uses the activity fallback when no view is declared", () => {
    expect(diagramTypeOf(undefined)).toBe("activity");
  });

  it.each([
    { view: view({}), expected: "activity" },
    {
      view: view({ viewType: "FpIbdView", rendering: "fpIbdDiagram" }),
      expected: "ibd",
    },
  ])("accepts the matching $expected renderer pair", ({ view: declaration, expected }) => {
    expect(diagramTypeOf(declaration)).toBe(expected);
  });

  it("rejects an unsupported explicit view type", () => {
    expect(() => diagramTypeOf(view({ viewType: "FpActvityView" }))).toThrow(
      "Unsupported view type 'FpActvityView' for view 'Example::diagram'",
    );
  });

  it("rejects a renderer that does not match the explicit view type", () => {
    expect(() => diagramTypeOf(view({
      viewType: "FpIbdView",
      rendering: "fpActivityDiagram",
    }))).toThrow(
      "View 'Example::diagram' of type 'FpIbdView' requires rendering 'fpIbdDiagram', received 'fpActivityDiagram'.",
    );
  });

  it("does not apply the no-view fallback to an explicit view without a renderer", () => {
    expect(() => diagramTypeOf(view({ rendering: undefined }))).toThrow(
      "View 'Example::diagram' of type 'FpActivityView' requires rendering 'fpActivityDiagram', received '<missing>'.",
    );
  });
});
