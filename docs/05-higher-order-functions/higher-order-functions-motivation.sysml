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
            out value;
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
            out value;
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
            in value;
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
            out value;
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
            out value;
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
            in value;
            @FpNodePresentation {
                :>> label = "[2, 4]";
                :>> role = "value";
                :>> laneId = "filter";
                :>> laneLabel = "Filter";
                :>> laneOrder = "2";
                :>> laneMemberOrder = "2";
            }
        }

        flow from mapValues.value to map.function;
        flow from square.value to map.values;
        flow from map._ to squares.value;
        flow from filterValues.value to 'filter'.predicate;
        flow from even.value to 'filter'.values;
        flow from 'filter'._ to evens.value;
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
