package MapExample {
    private import FpDiagram::*;

    action def Map {
        in function {
            @FpNodePresentation {
                :>> typeLabel = "Int ⟶ Int";
            }
        }
        in values {
            @FpNodePresentation {
                :>> typeLabel = "List Int";
            }
        }
        out _ {
            @FpNodePresentation {
                :>> typeLabel = "List Int";
                :>> label = "";
            }
        }
    }

    action def MapSquare {
        item square {
            out value;
            @FpNodePresentation {
                :>> label = "x ↦ x * x";
                :>> role = "hof";
                :>> tooltip = "square is passed to map.";
            }
        }
        item values {
            out value;
            @FpNodePresentation {
                :>> label = "[1, 2, 3]";
                :>> role = "value";
            }
        }
        action map : Map {
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = "map applies square to each list element.";
            }
        }
        item squares {
            in value;
            @FpNodePresentation {
                :>> label = "[1, 4, 9]";
                :>> role = "value";
                :>> tooltip = "One square for each input, in the same order.";
            }
        }

        flow from square.value to map.function;
        flow from values.value to map.values;
        flow from map._ to squares.value;
    }

    view diagram : FpActivityView {
        doc /* mapping square over 1, 2, 3 yields 1, 4, 9 */
        expose MapSquare;
        render fpActivityDiagram;
    }
}
