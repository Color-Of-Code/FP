# 0007 — ELK orthogonal routing with real ports

- **Status**: Accepted
- **Date**: 2026-04-28

## Context

The previous renderer used a layout engine for node placement and drew curved edges separately.
Dense diagrams needed clearer routing and reliable connections to named pins.

Alternatives included force-directed layout, Graphviz, and a custom orthogonal router. ELK provides
layered placement and orthogonal routing in the JavaScript toolchain.

## Decision

Use ELK for layered placement and orthogonal routing. Model action pins as ELK ports and connect
named flow endpoints to those ports. Use orthogonal polylines for rendered edges.

Layout code can adjust positions and routes after ELK runs, using shared geometry for pin and border
attachment points. See [layouting.md](../layouting.md) for the current coordinate and pin
conventions and [architecture.md](../architecture.md#layout) for the layout pipeline.

## Consequences

- ELK handles the initial graph placement and routing; the project retains targeted layout and
  routing adjustments for diagram-specific constraints.
- Ports keep named pins and their connected wires aligned, but require explicit graph construction
  and coordinate conversion at the ELK boundary.
- The renderer depends on ELK rather than maintaining multiple layout engines.
