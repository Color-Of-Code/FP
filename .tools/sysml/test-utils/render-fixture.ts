import { readFileSync } from "node:fs";
import { basename } from "node:path";
import { parse } from "../parser.ts";
import { modelToSvg } from "../render/index.ts";

export function renderFixture(file: string): Promise<string> {
  return modelToSvg(parse(readFileSync(file, "utf8")), basename(file, ".sysml"));
}
