package HigherOrderFunctionsMotivation {
    private import FpDiagram::*;

    action def MapSquare {
        in function : "Int ⟶ Int";
        in values : "List Int";
        out _ : "List Int";
    }
    action def FilterEven {
        in predicate : "Int ⟶ Bool";
        in values : "List Int";
        out _ : "List Int";
    }

    action def MapAndFilter {
        item mapValues : "[1, 2, 3, 4]" {
            @FpNodePresentation {
                :>> role = "value";
                :>> laneId = "map";
                :>> laneLabel = "Map";
                :>> laneOrder = "1";
                :>> laneMemberOrder = "0";
            }
        }
        item square : "x ↦ x * x" {
            @FpNodePresentation {
                :>> role = "hof";
                :>> tooltip = "Square transforms each input value.";
                :>> laneId = "transform";
                :>> laneLabel = "Transformation";
                :>> laneOrder = "0";
                :>> laneMemberOrder = "1";
            }
        }
        action map : MapSquare {
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = "map returns one transformed value per input.";
                :>> laneId = "map";
                :>> laneLabel = "Map";
                :>> laneOrder = "1";
                :>> laneMemberOrder = "1";
            }
        }
        item squares : "[1, 4, 9, 16]" {
            @FpNodePresentation {
                :>> role = "value";
                :>> laneId = "map";
                :>> laneLabel = "Map";
                :>> laneOrder = "1";
                :>> laneMemberOrder = "2";
            }
        }

        item filterValues : "[1, 2, 3, 4]" {
            @FpNodePresentation {
                :>> role = "value";
                :>> laneId = "filter";
                :>> laneLabel = "Filter";
                :>> laneOrder = "2";
                :>> laneMemberOrder = "0";
            }
        }
        item even : "x ↦ x is even" {
            @FpNodePresentation {
                :>> role = "hof";
                :>> tooltip = "even returns true only for even inputs.";
                :>> laneId = "predicate";
                :>> laneLabel = "Predicate";
                :>> laneOrder = "3";
                :>> laneMemberOrder = "1";
            }
        }
        action filter : FilterEven {
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = "filter keeps inputs for which the predicate is true.";
                :>> laneId = "filter";
                :>> laneLabel = "Filter";
                :>> laneOrder = "2";
                :>> laneMemberOrder = "1";
            }
        }
        item evens : "[2, 4]" {
            @FpNodePresentation {
                :>> role = "value";
                :>> laneId = "filter";
                :>> laneLabel = "Filter";
                :>> laneOrder = "2";
                :>> laneMemberOrder = "2";
            }
        }

        flow from mapValues to map;
        flow from square to map;
        flow from map to squares;
        flow from filterValues to filter;
        flow from even to filter;
        flow from filter to evens;
    }

    view diagram : FpActivityView {
        @FpViewPresentation {
            :>> alignLaneColumns = "true";
        }
        doc /* Map transforms; filter selects */
        expose MapAndFilter;
        render fpActivityDiagram;
    }
}
