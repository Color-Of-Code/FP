package MapTransforms {
    private import FpDiagram::*;

    action def MapSquare {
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

    action def Transform {
        item square {
            out value;
            @FpNodePresentation {
                :>> label = "x ↦ x * x";
                :>> role = "hof";
                :>> tooltip = "Square transforms each input value.";
                :>> laneId = "function";
                :>> laneLabel = "Function argument";
                :>> laneOrder = "0";
                :>> laneMemberOrder = "1";
            }
        }
        item values {
            out value;
            @FpNodePresentation {
                :>> label = "[1, 2, 3, 4]";
                :>> role = "value";
                :>> laneId = "list";
                :>> laneLabel = "List operation";
                :>> laneOrder = "1";
                :>> laneMemberOrder = "0";
            }
        }
        action map : MapSquare {
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = "map returns one transformed value per input.";
                :>> laneId = "list";
                :>> laneMemberOrder = "1";
            }
        }
        item squares {
            in value;
            @FpNodePresentation {
                :>> label = "[1, 4, 9, 16]";
                :>> role = "value";
                :>> laneId = "list";
                :>> laneMemberOrder = "2";
            }
        }

        flow from square.value to map.function;
        flow from values.value to map.values;
        flow from map._ to squares.value;
    }

    view diagram : FpActivityView {
        @FpViewPresentation {
            :>> alignLaneColumns = "true";
        }
        doc /* Map transforms */
        expose Transform;
        render fpActivityDiagram;
    }
}
