export type Direction = "in" | "out" | "inout";

export interface DirectedPin {
  readonly id: string;
  readonly direction?: Direction;
  readonly label?: string;
}

export function permits(
  direction: Direction | undefined,
  required: "in" | "out",
): boolean {
  return direction === required || direction === "inout";
}

export function pinsFor(
  pins: readonly DirectedPin[],
  direction: "in" | "out",
): readonly DirectedPin[] {
  return pins.filter(pin => permits(pin.direction, direction));
}

export function pinIds(
  pins: readonly DirectedPin[],
  direction: "in" | "out",
): string[] {
  return pinsFor(pins, direction).map(pin => pin.id);
}

export function pinConfiguration(pins: readonly DirectedPin[]) {
  const labelsFor = (direction: "in" | "out") => new Map(
    pinsFor(pins, direction).flatMap(pin =>
      pin.label === undefined ? [] : [[pin.id, pin.label] as const]),
  );
  const inputLabels = labelsFor("in");
  const outputLabels = labelsFor("out");
  return {
    inPins: pinIds(pins, "in"),
    outPins: pinIds(pins, "out"),
    pinLabels: inputLabels.size > 0 || outputLabels.size > 0
      ? { in: inputLabels, out: outputLabels }
      : undefined,
  };
}
