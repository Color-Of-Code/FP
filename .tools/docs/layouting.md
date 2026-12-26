# Layout geometry

The SysML renderer uses ELK for layered node placement and orthogonal routing. The layout code then
adjusts positions and routes where needed before rendering SVG. This guide explains the coordinate
conventions shared by those stages; see [architecture.md](architecture.md) for the full pipeline.

## Coordinates and boxes

Diagram coordinates follow SVG: x increases to the right and y increases downwards. Points and
vectors are `[x, y]` tuples.

| Geometry          | Position                                     | Dimensions or extent     |
| ----------------- | -------------------------------------------- | ------------------------ |
| `GNode`           | Center `(x, y)`                              | Width `w`, height `h`    |
| `CenteredBox`     | Center `(x, y)`                              | Width `w`, height `h`    |
| `Bounds`          | Corners `(x0, y0)` and `(x1, y1)`            | Derived from the corners |
| `LaneGeom`        | Top-left `(x, y)` in diagram coordinates     | Width `w`, height `h`    |
| ELK node          | Top-left `(x, y)` relative to its parent     | Width and height         |
| ELK port          | Top-left `(x, y)` relative to its node       | Width and height         |
| SVG rectangle     | Top-left `(x, y)` in its coordinate space    | Width and height         |
| Routed edge point | `[x, y]` in the layout's diagram coordinates | Point on a polyline      |

`CenteredBox` is useful when moving, aligning, or resizing around a center. `Bounds` is useful for
containment and intersection checks. They describe the same rectangle differently; do not treat a
center as a top-left corner. In [geometry.ts](../sysml/lib/geometry.ts), `Box` is an alias for
`Bounds`.

For example:

```ts
const node = { x: 100, y: 80, w: 60, h: 40 };
boxOf(node); // { x0: 70, y0: 60, x1: 130, y1: 100 }
resizeHeight(node, 80); // { x: 100, y: 80, w: 60, h: 80 }
square([100, 80], 8); // { x: 100, y: 80, w: 8, h: 8 }
pad(node, 5); // { x: 100, y: 80, w: 70, h: 50 }
pad(node, { top: 2, right: 8, bottom: 6, left: 4 });
// { x: 102, y: 82, w: 72, h: 48 }
```

`union` returns the smallest bounds containing a **non-empty** list of bounds. `grow` adds padding
to bounds, `inside` tests containment, and `overlap` tests whether interiors overlap; touching edges
alone do not overlap. `overlapsAny` compares two collections without filling gaps between bounds.
`pad` adds space around a centered box; asymmetric padding shifts the outer box's center while
leaving the original box in place. These operations are defined in
[geometry.ts](../sysml/lib/geometry.ts).

## Linear layout and composition

[linear-layout.ts](../sysml/lib/linear-layout.ts) arranges sizes along an axis. `linearLayout`
returns each item's start and center, plus the total extent, excluding the origin:

```ts
linearLayout([10, 20, 30], 5, 10);
// { starts: [10, 25, 50], centers: [15, 35, 65], extent: 70 }
```

The gap appears only between items. An empty layout has no positions and an extent of zero.

`vstack` applies the same spacing rule vertically. It takes sizes and a gap, and returns a `box`
enclosing the stack and positioned `children` in input order. The stack starts at y zero, and all
children share x center zero:

```ts
vstack(
  [
    { w: 4, h: 10 },
    { w: 8, h: 20 },
  ],
  5,
);
// {
//   box: { x: 0, y: 17.5, w: 8, h: 35 },
//   children: [{ x: 0, y: 5, w: 4, h: 10 }, { x: 0, y: 25, w: 8, h: 20 }]
// }
```

The returned boxes can be translated, padded, or composed further. Lane layout uses these operations
to stack members and position top-down rows and columns; explicit row slots preserve alignment
across lanes, including where a lane has no member in a row. Title layout uses a vertical stack for
line positions and a padded enclosing box for the title's size.

## Sides and anchors

An anchor is a point on a side of a centered box. With no offset it is the side's midpoint. Offsets
run along the side in screen-coordinate order, not clockwise around the box:

| Side    | Outward vector | Positive offset |
| ------- | -------------- | --------------- |
| `UP`    | `[0, -1]`      | Right           |
| `DOWN`  | `[0, 1]`       | Right           |
| `LEFT`  | `[-1, 0]`      | Down            |
| `RIGHT` | `[1, 0]`       | Down            |

The outward vector points away from the node and helps determine how a wire approaches a side. The
tangent vector gives the direction of positive offsets. For a side with normal `n`, tangent `t`,
center `c`, and offset `d`, `anchor` calculates the side midpoint from `c` and the relevant
half-dimension, then adds `d * t`.

```ts
const node = { x: 100, y: 80, w: 60, h: 40 };
anchor(node, "RIGHT"); // [130, 80]
anchor(node, "RIGHT", -10); // [130, 70]
anchor(node, "UP", 10); // [110, 60]
```

`portOn` pairs an anchor with its outward vector for routing. The same anchor convention is used for
pinless border attachments and decision or merge vertices.

## Pin placement

An action's `pinPlacements` stores each input and output pin separately as a `PinPlacement`:

```ts
{ side: "LEFT", offset: -10 }
```

The offset is measured from the node center along the indicated side. A pin square straddles the
node border: its center is on that border. Its size comes from the shared `PIN_SZ` theme value, not
from its placement.

[pin-geometry.ts](../sysml/layout/pin-geometry.ts) derives the geometry used by routing and
rendering:

1. `pinCenter(node, placement)` finds the anchor on the node border.
2. `pinBox(node, placement)` constructs a centered square around that point.
3. `pinTip(node, placement)` finds the midpoint of the square's outward edge, where the wire meets
   the pin.
4. `pinCaptionPlacement(box, side, text)` places the caption relative to the same square.

For a node centered at `(100, 80)` with width `60` and height `40`, a left pin at offset `-10` has
center `(70, 70)`. If the pin is 8 units wide, its box is centered there and its outward tip is
`(66, 70)`. The renderer draws the square using its top-left `(66, 66)`; routing uses the tip. Using
the same placement avoids a gap between wire and pin.

### One pin from slot to wire tip

Consider an action centered at `(100, 100)`, sized `80 × 40`, with one input pin `upper` assigned to
the `UP` side and captioned `abc`. With no recorded placement, its single slot on that side has
offset `0`. The pin center is `(100, 80)`, on the node's top border. With `PIN_SZ = 8`, the square
has bounds `(96, 76)` to `(104, 84)`, and the wire tip is `(100, 76)`, the midpoint of its outer
edge.

The `UP` caption starts at `(108, 74)`; its measured bounds are `(108, 66)` to `(122, 76)`. These
coordinates are asserted in [node-geometry.test.ts](../sysml/layout/node-geometry.test.ts). The
caption extends the node's visible bounds above the pin and body. Hiding it removes those caption
bounds from the visible geometry, but leaves the slot, pin square, and wire tip unchanged: routing
and drawing the pin use the same placement. The
[snapshot workflow](../../specs/tooling.md#snapshot-workflow) describes verification when an
intentional rendering change affects snapshots.

Moving a node moves its pins with it. `resizeHeight` changes height without moving the center: a
left or right pin keeps its vertical position, while a top or bottom pin moves with its border.
Recentering is different: if the node center moves down by 10 but a side pin must stay at the same
vertical coordinate, subtract 10 from that pin's offset. Layout uses this distinction when
straightening an input while keeping other side pins stationary.

### Default slots

When layout has not recorded a placement, `pinPlacementForNode` finds the pin's slot and derives an
offset. Pins are numbered separately by direction and side. Without a configured gap they are spaced
evenly along the side; with `pinGap`, adjacent centers are `PIN_SZ + pinGap` apart and the group is
centered. For example, two pins on a 60-unit side have offsets `-10` and `10` with even spacing.
With an 8-unit pin and an 8-unit gap, their offsets are `-8` and `8`.

In a left-to-right (`LR`) layout the default input and output sides are `LEFT` and `RIGHT`; in a
top-to-bottom (`TB`) layout they are `UP` and `DOWN`. Explicit side assignments can override these
defaults, for example when a flow crosses lanes.

### Occupied space

[node-geometry.ts](../sysml/layout/node-geometry.ts) derives pin squares and visible captions once
from a node. `nodeGeometry` returns the pins and three sets of bounds:

- `occupied` contains the body and, for an action, each pin as separate rectangles.
- `captions` contains visible, nonempty pin captions.
- `visible` combines the body, pins, and captions.

Each visible caption has a text placement with an origin, alignment, and baseline. Its measured
bounds guide collision checks and label placement; rendering derives SVG attributes from the same
placement. Layout passes reuse geometry while a node object is unchanged; replacing a node computes
fresh geometry.

Separate rectangles leave space beside a protruding pin available for routing. For example, a body
ending at `x = 140` with an 8-unit right pin extends to `x = 144` only at that pin:

```ts
const parts = [
  { x0: 60, y0: 80, x1: 140, y1: 120 }, // body
  { x0: 136, y0: 96, x1: 144, y1: 104 }, // pin
];
```

For these bounds, `pathClearsBoxes(path, parts, clearance)` gives:

| Path                      | Clearance | Result                          |
| ------------------------- | --------- | ------------------------------- |
| `[[142, 90], [142, 110]]` | 0         | `false`: crosses the pin        |
| `[[142, 80], [142, 90]]`  | 0         | `true`: beside the pin          |
| `[[146, 90], [146, 110]]` | 3         | `false`: within pin's clearance |

`clearanceBounds` grows each rectangle independently. Lane rerouting, pinless-block alignment, and
edge-label placement use visible bounds with their own clearance rules; other placement passes can
still use body dimensions. Lane rerouting prepares clearance-expanded bounds for the positioned
nodes, then excludes each wire's source and target so it can reach them. It falls back to the
default route if it cannot find a clear one.

Action sizing and caption bounds share an estimated character width, not measured glyphs, so they
cannot guarantee text clearance. Hidden input captions and empty captions contribute no width or
bounds.

## ELK and SVG boundaries

[elk.ts](../sysml/layout/elk.ts) translates between ELK's top-left coordinates and the graph's
center-based representation. For an ELK node at `(40, 60)` with size `60 × 40`, the graph node
center is `(70, 80)`. For a pin port, the adapter converts its node-local top-left to a pin center,
then measures its offset from the node center along its side.

For example, on a 60-by-40 node, an 8-by-8 left port at `(-4, 6)` has local center `(0, 10)`. The
node's local center is `(30, 20)`, so the placement is `{ side: "LEFT", offset: -10 }`. For
fixed-position ELK ports, the adapter performs the reverse conversion. ELK pin ports use a border
offset so that their squares straddle the node border.

The renderer converts centered boxes to SVG rectangle corners when drawing. Lane rectangles are
already stored by top-left corner. When the diagram is shifted into its frame,
[coordinates.ts](../sysml/layout/coordinates.ts) translates nodes, routes, and lanes together
without resizing the canvas; node-relative pin offsets do not change.

## Placement and routing

[layout/index.ts](../sysml/layout/index.ts) sizes the graph, requests ELK placement and routes,
applies lane positioning when needed, and adjusts routes after nodes move. A routed edge keeps its
graph edge and polyline together; an ELK edge without a route section starts with an empty path.

Placement and routing share the pin's derived tip and outward direction. For example, a lane pass
can align a receiving pin with a source and reroute the wire to the resulting tip. Adjustments check
the surrounding geometry before replacing eligible bends. Input straightening retries blocked feeds
until stable: each accepted rewrite shortens one route and leaves the others unchanged. Geometry
comparison separates body changes from changed pins and captions. A moved pin or caption must also
clear other wires attached to the same action, without blocking their unchanged pin contacts.
Pinless nodes attach to border anchors instead. Finally, the canvas encloses visible node bodies,
pins, captions, and routed wires. Content outside the top or left shifts nodes, wires, and lanes
together; lanes touching the right or bottom edge grow with the canvas.

For verification of layout changes and generated diagrams, follow the
[snapshot workflow](../../specs/tooling.md#snapshot-workflow).
