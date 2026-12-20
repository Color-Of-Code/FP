package HigherOrderFunctionsMotivation {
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
    action def FilterEven {
        in predicate {
            @FpNodePresentation {
                :>> typeLabel = "Int ⟶ Bool";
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

    action def MapAndFilter {
        item mapValues {
            @FpNodePresentation {
                :>> label = "[1, 2, 3, 4]";
                :>> role = "value";
                :>> laneId = "map";
                :>> laneLabel = "Map";
                :>> laneOrder = "1";
                :>> laneMemberOrder = "0";
            }
        }
        item square {
            @FpNodePresentation {
                :>> label = "x ↦ x * x";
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
        item squares {
            @FpNodePresentation {
                :>> label = "[1, 4, 9, 16]";
                :>> role = "value";
                :>> laneId = "map";
                :>> laneLabel = "Map";
                :>> laneOrder = "1";
                :>> laneMemberOrder = "2";
            }
        }

        item filterValues {
            @FpNodePresentation {
                :>> label = "[1, 2, 3, 4]";
                :>> role = "value";
                :>> laneId = "filter";
                :>> laneLabel = "Filter";
                :>> laneOrder = "2";
                :>> laneMemberOrder = "0";
            }
        }
        item even {
            @FpNodePresentation {
                :>> label = "x ↦ x is even";
                :>> role = "hof";
                :>> tooltip = "even returns true only for even inputs.";
                :>> laneId = "predicate";
                :>> laneLabel = "Predicate";
                :>> laneOrder = "3";
                :>> laneMemberOrder = "1";
            }
        }
        action 'filter' : FilterEven {
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = "filter keeps inputs for which the predicate is true.";
                :>> laneId = "filter";
                :>> laneLabel = "Filter";
                :>> laneOrder = "2";
                :>> laneMemberOrder = "1";
            }
        }
        item evens {
            @FpNodePresentation {
                :>> label = "[2, 4]";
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
        flow from filterValues to 'filter';
        flow from even to 'filter';
        flow from 'filter' to evens;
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
