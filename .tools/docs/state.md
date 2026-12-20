# Current state

This page tracks verified tooling limitations and open work. For setup and commands, see the
[tooling prerequisites](../../specs/tooling.md#prerequisites) and
[Make targets](../../specs/tooling.md#make-targets). For dependency versions, see the
[tooling manifest](../package.json) and [VS Code extension manifest](../vscode-sysml/package.json).
For pipeline details, see the [architecture guide](architecture.md).

## Known limitations and open work

- **Activity start and end markers:** The [graph model](../sysml/model/graph.ts) and
  [SVG renderer](../sysml/render/nodes.ts) support `initial` and `final` node kinds, but the
  [activity builder](../sysml/build/activity.ts) does not create them from SysML sources. Decide
  whether to expose them to authors or remove the unused support.
