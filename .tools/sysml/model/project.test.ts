import fs from "node:fs";
import { describe, expect, it } from "vitest";
import { parse } from "../parser.ts";
import { projectDiagram } from "./project.ts";

const activity = fs.readFileSync(new URL("../test-utils/interop/activity.sysml", import.meta.url), "utf8");

const projectionError = (source: string): string | undefined => {
  const projection = projectDiagram(parse(source));
  return projection._tag === "Left" ? projection.left : undefined;
};

const extraView = `
    view other : FpActivityView {
        expose Compute;
        render fpActivityDiagram;
    }
}`;

describe("projectDiagram", () => {
  it("projects the one view onto its exposed action definition", () => {
    expect(projectDiagram(parse(activity))).toMatchObject({
      _tag: "Right",
      right: { type: "activity", definition: { name: "Compute" }, diagram: { diagType: "activity" } },
    });
  });

  it.each([
    ["no view", activity.replace(/\n {4}view diagram[\s\S]*?\n {4}\}\n/, "\n"),
      "Rendering requires exactly one view; found none."],
    ["two views", activity.replace(/\}\s*$/, extraView),
      "Rendering requires exactly one view; found 2: PortableActivity::diagram, PortableActivity::other."],
    ["no exposure", activity.replace("expose Compute;", ""),
      "View 'PortableActivity::diagram' must expose exactly one definition to render; found none."],
    ["two exposures", activity.replace("expose Compute;", "expose Compute; expose Other;")
      .replace("view diagram", "action def Other { action step; }\n    view diagram"),
      "View 'PortableActivity::diagram' must expose exactly one definition to render; found 2: PortableActivity::Compute, PortableActivity::Other."],
    ["a definition of the wrong kind", activity.replace("expose Compute;", "expose Board;")
      .replace("view diagram", "part def Board;\n    view diagram"),
      "View 'PortableActivity::diagram' of type 'FpDiagram::FpActivityView' cannot render 'PortableActivity::Board'; expected an action definition with a body."],
    ["a signature-only action definition", activity.replace("expose Compute;", "expose Signature;")
      .replace("view diagram", "action def Signature { in x; }\n    view diagram"),
      "cannot render 'PortableActivity::Signature'; expected an action definition with a body."],
    ["a mismatched rendering", activity.replace("render fpActivityDiagram;", "render fpIbdDiagram;"),
      "View 'PortableActivity::diagram' of type 'FpDiagram::FpActivityView' requires rendering 'FpDiagram::fpActivityDiagram', received 'FpDiagram::fpIbdDiagram'."],
    ["an unsupported view type", activity.replace(": FpActivityView", ": StandardViewDefinitions::GeneralView"),
      "Unsupported view type 'StandardViewDefinitions::GeneralView' for view 'PortableActivity::diagram'."],
  ])("explains %s", (_description, source, message) => {
    expect(projectionError(source)).toContain(message);
  });
});
