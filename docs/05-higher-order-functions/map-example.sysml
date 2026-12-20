package MapExample {
    private import FpDiagram::*;

    action def Map {
        in function : "Int ⟶ Int";
        in values : "List Int";
        out _ : "List Int";
    }

    action def MapSquare {
        item square : "x ↦ x * x" {
            @FpNodePresentation {
                :>> role = "hof";
                :>> tooltip = "square is passed to map.";
            }
        }
        item values : "[1, 2, 3]" {
            @FpNodePresentation {
                :>> role = "value";
            }
        }
        action map : Map {
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = "map applies square to each list element.";
            }
        }
        item squares : "[1, 4, 9]" {
            @FpNodePresentation {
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
