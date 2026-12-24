package FilterSelects {
    private import FpDiagram::*;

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

    action def Select {
        item even {
            out value;
            @FpNodePresentation {
                :>> label = "x ↦ x is even";
                :>> role = "hof";
                :>> tooltip = "even returns true only for even inputs.";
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
        action 'filter' : FilterEven {
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = "filter keeps inputs for which the predicate is true.";
                :>> laneId = "list";
                :>> laneMemberOrder = "1";
            }
        }
        item evens {
            in value;
            @FpNodePresentation {
                :>> label = "[2, 4]";
                :>> role = "value";
                :>> laneId = "list";
                :>> laneMemberOrder = "2";
            }
        }

        flow from even.value to 'filter'.predicate;
        flow from values.value to 'filter'.values;
        flow from 'filter'._ to evens.value;
    }

    view diagram : FpActivityView {
        @FpViewPresentation {
            :>> alignLaneColumns = "true";
        }
        doc /* Filter selects */
        expose Select;
        render fpActivityDiagram;
    }
}
