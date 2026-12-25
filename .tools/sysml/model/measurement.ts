import { maxBy } from "../lib/fp.ts";
import {
  ACTION_H,
  ACTION_W,
  DECISION_SZ,
  FINAL_R,
  INIT_R,
  OBJECT_H,
  OBJECT_W,
  PIN_PIN,
  PIN_SZ,
} from "../theme/theme.ts";
import type { GNode, Side } from "./graph.ts";
import { displayName } from "./names.ts";

export const ACTION_LINE_HEIGHT = 13;
export const NOTE_LINE_HEIGHT = 14;
export const PIN_LABEL_FONT_SIZE = 8;
export const PIN_LABEL_CHAR_WIDTH = 4.4;

export function measureTextBlock(
  lines: readonly string[],
  characterWidth: number,
  lineHeight: number,
  paddingWidth: number,
  paddingHeight: number,
): [number, number] {
  const longest = maxBy(lines, line => line.length)?.length ?? 0;
  return [
    Math.ceil(longest * characterWidth) + paddingWidth,
    lines.length * lineHeight + paddingHeight,
  ];
}

export function measureAction(n: GNode): [number, number] {
  const lines = n.label.split("\n");
  const longest = maxBy(lines, line => line.length)?.length ?? 0;
  const centreLabel = Math.ceil(longest * 6);
  const baseWidth = Math.max(ACTION_W, centreLabel + 36);
  const captionWidth = (pins: readonly string[], direction: "in" | "out", visible: boolean): number =>
    visible
      ? Math.max(0, ...pins.map(pin =>
        Math.ceil((n.pinLabels?.[direction].get(pin) ?? displayName(pin)).length * PIN_LABEL_CHAR_WIDTH)))
      : 0;
  const pinsOn = (side: Side, direction: "in" | "out"): readonly string[] => {
    const selection = direction === "in"
      ? { pins: n.inPins, sides: n.inPinSides }
      : { pins: n.outPins, sides: n.outPinSides };
    return selection.pins.filter(pin =>
      (selection.sides?.[pin] ?? (direction === "in" ? "LEFT" : "RIGHT")) === side);
  };
  const sides = (["LEFT", "RIGHT"] as const).map(side => ({
    inputs: pinsOn(side, "in"),
    outputs: pinsOn(side, "out"),
  }));
  const width = Math.max(
    baseWidth,
    ...sides.map(({ inputs, outputs }) =>
      centreLabel + 2 * (Math.max(
        captionWidth(inputs, "in", !n.hideInPinLabels),
        captionWidth(outputs, "out", true),
      ) + 12)),
  );
  const pinRows = Math.max(...sides.map(({ inputs, outputs }) => inputs.length + outputs.length));
  const pinSpan = (count: number, gap: number) =>
    count * PIN_SZ + Math.max(0, count - 1) * gap + 12;
  const height = Math.max(
    ACTION_H,
    pinRows > 2 || (pinRows === 2 && width > baseWidth) ? 56 : ACTION_H,
    pinSpan(pinRows, n.pinGap ?? PIN_PIN),
    lines.length * ACTION_LINE_HEIGHT + 16,
  );
  return [width, height];
}

export function measureNote(n: GNode): [number, number] {
  const lines = n.noteLines ?? [n.label];
  const [width, height] = measureTextBlock(lines, 5.7, NOTE_LINE_HEIGHT, 18, 12);
  return [Math.max(80, width), Math.max(28, height)];
}

export function measureObject(n: GNode): [number, number] {
  return [Math.max(OBJECT_W, n.label.length * 7.2 + 20), OBJECT_H];
}

export function nodeDimensions(n: GNode): [number, number] {
  if (n.kind === "initial") return [INIT_R * 2, INIT_R * 2];
  if (n.kind === "final") return [FINAL_R * 2, FINAL_R * 2];
  if (n.kind === "decision" || n.kind === "merge") {
    const w = n.label ? Math.max(DECISION_SZ, n.label.length * 6 + 16) : DECISION_SZ;
    return [w, DECISION_SZ];
  }
  if (n.kind === "action") return measureAction(n);
  if (n.kind === "note") return measureNote(n);
  if (n.boundaryPort) return [PIN_SZ, PIN_SZ];
  return measureObject(n);
}
