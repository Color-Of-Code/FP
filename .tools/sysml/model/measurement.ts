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
import { defaultPinSide, pinsAndSides, visiblePinCaption, type GNode, type Side } from "./graph.ts";
import type { LayoutDirection } from "./ast.ts";

export const ACTION_LINE_HEIGHT = 13;
export const NOTE_LINE_HEIGHT = 14;
export const PIN_LABEL_FONT_SIZE = 8;
export const PIN_LABEL_CHAR_WIDTH = 4.4;

export const pinPitch = (gap: number): number => PIN_SZ + gap;

export const pinCaptionWidth = (text: string): number =>
  Math.ceil(text.length * PIN_LABEL_CHAR_WIDTH);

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

export function measureAction(n: GNode, rankdir: LayoutDirection = "LR"): [number, number] {
  const lines = n.label.split("\n");
  const [labelWidth, labelHeight] = measureTextBlock(lines, 6, ACTION_LINE_HEIGHT, 0, 0);
  const baseWidth = Math.max(ACTION_W, labelWidth + 36);
  const inputPins = pinsAndSides(n, "in");
  const outputPins = pinsAndSides(n, "out");
  const sideMetrics = (side: Side) => {
    const inputs = inputPins.pins.filter(pin =>
      (inputPins.sides?.[pin] ?? defaultPinSide("in", rankdir)) === side);
    const outputs = outputPins.pins.filter(pin =>
      (outputPins.sides?.[pin] ?? defaultPinSide("out", rankdir)) === side);
    return {
      pinCount: inputs.length + outputs.length,
      widestCaption: Math.max(
        0,
        ...inputs.map(pin => pinCaptionWidth(visiblePinCaption(n, "in", pin) ?? "")),
        ...outputs.map(pin => pinCaptionWidth(visiblePinCaption(n, "out", pin) ?? "")),
      ),
    };
  };
  const sides = (["LEFT", "RIGHT"] as const).map(sideMetrics);
  const width = Math.max(
    baseWidth,
    ...sides.map(({ widestCaption }) =>
      labelWidth + 2 * (widestCaption + 12)),
  );
  const pinRows = Math.max(...sides.map(({ pinCount }) => pinCount));
  const pinSpan = (count: number, gap: number) =>
    (count === 0 ? 0 : PIN_SZ + (count - 1) * pinPitch(gap)) + 12;
  const height = Math.max(
    ACTION_H,
    pinRows > 2 || (pinRows === 2 && width > baseWidth) ? 56 : ACTION_H,
    pinSpan(pinRows, n.pinGap ?? PIN_PIN),
    labelHeight + 16,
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

export function nodeDimensions(n: GNode, rankdir: LayoutDirection = "LR"): [number, number] {
  if (n.kind === "initial") return [INIT_R * 2, INIT_R * 2];
  if (n.kind === "final") return [FINAL_R * 2, FINAL_R * 2];
  if (n.kind === "decision" || n.kind === "merge") {
    const w = n.label ? Math.max(DECISION_SZ, n.label.length * 6 + 16) : DECISION_SZ;
    return [w, DECISION_SZ];
  }
  if (n.kind === "action") return measureAction(n, rankdir);
  if (n.kind === "note") return measureNote(n);
  if (n.boundaryPort) return [PIN_SZ, PIN_SZ];
  return measureObject(n);
}
