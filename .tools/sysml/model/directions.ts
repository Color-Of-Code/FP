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

export function reverseDirection(direction: Direction): Direction {
  return direction === "in" ? "out" : direction === "out" ? "in" : "inout";
}

export function pinIds(
  pins: readonly DirectedPin[],
  direction: "in" | "out",
): string[] {
  return pins.filter(pin => permits(pin.direction, direction)).map(pin => pin.id);
}

export function pinConfiguration(pins: readonly DirectedPin[]) {
  const inputLabels = new Map(
    pins.flatMap(pin => pin.label !== undefined && permits(pin.direction, "in")
      ? [[pin.id, pin.label] as const]
      : []),
  );
  const outputLabels = new Map(
    pins.flatMap(pin => pin.label !== undefined && permits(pin.direction, "out")
      ? [[pin.id, pin.label] as const]
      : []),
  );
  return {
    inPins: pinIds(pins, "in"),
    outPins: pinIds(pins, "out"),
    pinLabels: inputLabels.size > 0 || outputLabels.size > 0
      ? { in: inputLabels, out: outputLabels }
      : undefined,
  };
}
