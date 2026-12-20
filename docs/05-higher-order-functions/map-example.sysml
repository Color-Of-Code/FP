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
            @FpNodePresentation {
                :>> label = "x ↦ x * x";
                :>> role = "hof";
                :>> tooltip = "square is passed to map.";
            }
        }
        item values {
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
            @FpNodePresentation {
                :>> label = "[1, 4, 9]";
                :>> role = "value";
                :>> tooltip = "One square for each input, in the same order.";
            }
        }

        flow from square to map;
        flow from values to map;
        flow from map to squares;
    }

    view diagram : FpActivityView {
        doc /* mapping square over 1, 2, 3 yields 1, 4, 9 */
        expose MapSquare;
        render fpActivityDiagram;
    }
}
