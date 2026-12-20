interface Fence {
  marker: "`" | "~";
  length: number;
}

interface ScanState {
  fence: Fence | undefined;
  markdown: string;
}

function isClosingFence(line: string, fence: Fence): boolean {
  const run = /^ {0,3}(`+|~+)[ \t]*\r?$/.exec(line)?.[1];
  const length = run?.length ?? 0;
  return run?.startsWith(fence.marker) === true &&
    length >= fence.length &&
    run === fence.marker.repeat(length);
}

export function maskFencedCodeBlocks(markdown: string): string {
  return markdown.split("\n").reduce<ScanState>((state, line, index) => {
    const separator = index === 0 ? "" : "\n";
    if (state.fence) {
      return {
        fence: isClosingFence(line, state.fence) ? undefined : state.fence,
        markdown: `${state.markdown}${separator}`,
      };
    }

    const opening = /^ {0,3}(`{3,}|~{3,})(.*)$/.exec(line);
    const run = opening?.[1];
    const info = opening?.[2] ?? "";
    const marker = run?.startsWith("`") ? "`" : run?.startsWith("~") ? "~" : undefined;
    if (
      !run ||
      !marker ||
      (marker === "`" && info.includes("`"))
    ) {
      return { fence: undefined, markdown: `${state.markdown}${separator}${line}` };
    }

    return {
      fence: { marker, length: run.length },
      markdown: `${state.markdown}${separator}`,
    };
  }, { fence: undefined, markdown: "" }).markdown;
}
