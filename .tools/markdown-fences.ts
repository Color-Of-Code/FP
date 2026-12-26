interface Fence {
  marker: "`" | "~";
  length: number;
}

function isClosingFence(line: string, fence: Fence): boolean {
  const run = /^ {0,3}(`+|~+)[ \t]*\r?$/.exec(line)?.[1];
  return run !== undefined && run.startsWith(fence.marker) && run.length >= fence.length;
}

function openingFence(line: string): Fence | undefined {
  const [, run, info] = /^ {0,3}(`{3,}|~{3,})(.*)$/.exec(line) ?? [];
  if (!run) return undefined;
  const marker = run.startsWith("`") ? "`" : "~";
  if (marker === "`" && info?.includes("`")) return undefined;
  return { marker, length: run.length };
}

export function maskFencedCodeBlocks(markdown: string): string {
  // eslint-disable-next-line functional/no-let
  let fence: Fence | undefined;
  return markdown.split("\n").map(line => {
    if (fence) {
      if (isClosingFence(line, fence)) fence = undefined;
      return "";
    }
    fence = openingFence(line);
    return fence ? "" : line;
  }).join("\n");
}
