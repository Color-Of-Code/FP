package CurryingPartialMap {
    private import FpDiagram::*;

    action def ApplyFirst {
        in value : Int;
        out _ : "Int ⟶ Int";
    }
    action def Apply {
        in function : "Int ⟶ Int";
        in value : Int;
        out _ : Int;
    }
    action def Map {
        in function : "Int ⟶ Int";
        in values : "List Int";
        out _ : "List Int";
    }

    action def CurryingPartialMap {
        item five : "5" {
            @FpNodePresentation {
                :>> role = "value";
                :>> laneId = "build";
                :>> laneLabel = "Build add5 once";
                :>> laneOrder = "1";
                :>> laneMemberOrder = "0";
            }
        }
        action curriedAdd : ApplyFirst {
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = "Call curriedAdd with 5 to return add5.";
                :>> laneId = "build";
                :>> laneLabel = "Build add5 once";
                :>> laneOrder = "1";
                :>> laneMemberOrder = "1";
            }
        }
        item add5 : "add5: b ↦ 5 + b" {
            @FpNodePresentation {
                :>> role = "hof";
                :>> tooltip = "The returned function keeps 5 and waits for its input.";
                :>> laneId = "build";
                :>> laneLabel = "Build add5 once";
                :>> laneOrder = "1";
                :>> laneMemberOrder = "2";
            }
        }

        item three : "3" {
            @FpNodePresentation {
                :>> role = "value";
                :>> laneId = "call";
                :>> laneLabel = "Call add5 once";
                :>> laneOrder = "0";
                :>> laneMemberOrder = "0";
            }
        }
        action apply : Apply {
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = "Call add5 with 3.";
                :>> laneId = "call";
                :>> laneLabel = "Call add5 once";
                :>> laneOrder = "0";
                :>> laneMemberOrder = "2";
            }
        }
        item eight : "8" {
            @FpNodePresentation {
                :>> role = "value";
                :>> laneId = "call";
                :>> laneLabel = "Call add5 once";
                :>> laneOrder = "0";
                :>> laneMemberOrder = "3";
            }
        }

        item numbers : "[1, 2, 3]" {
            @FpNodePresentation {
                :>> role = "value";
                :>> laneId = "map";
                :>> laneLabel = "Map add5";
                :>> laneOrder = "2";
                :>> laneMemberOrder = "0";
            }
        }
        action map : Map {
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = "map applies add5 to each list element.";
                :>> laneId = "map";
                :>> laneLabel = "Map add5";
                :>> laneOrder = "2";
                :>> laneMemberOrder = "2";
            }
        }
        item results : "[6, 7, 8]" {
            @FpNodePresentation {
                :>> role = "value";
                :>> tooltip = "Each element is increased by 5; the list order is unchanged.";
                :>> laneId = "map";
                :>> laneLabel = "Map add5";
                :>> laneOrder = "2";
                :>> laneMemberOrder = "3";
            }
        }

        flow from five to curriedAdd : "first argument";
        flow from curriedAdd to add5 : "returns";
        flow from add5 to apply;
        flow from three to apply;
        flow from apply to eight;
        flow from add5 to map;
        flow from numbers to map;
        flow from map to results;
    }

    view diagram : FpActivityView {
        @FpViewPresentation {
            :>> alignLaneColumns = "true";
        }
        doc /*Build add5 once, then call it or map it*/
        expose CurryingPartialMap;
        render fpActivityDiagram;
    }
}
