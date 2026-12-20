package FunctionMapping {
    private import FpDiagram::*;

    action def Mapping {
        item zero {
            out value;
            @FpNodePresentation {
                :>> label = "0";
                :>> role = "value";
                :>> laneId = "target0";
                :>> laneLabel = "codomain 0";
                :>> laneOrder = "0";
                :>> laneMemberOrder = "0";
            }
        }
        item twiceZero {
            in value;
            @FpNodePresentation {
                :>> label = "0";
                :>> role = "value";
                :>> laneId = "target0";
                :>> laneLabel = "codomain 0";
                :>> laneOrder = "0";
                :>> laneMemberOrder = "1";
            }
        }

        item unusedOne {
            @FpNodePresentation {
                :>> label = "1";
                :>> role = "value";
                :>> laneId = "target1";
                :>> laneLabel = "codomain 1";
                :>> laneOrder = "1";
                :>> laneMemberOrder = "1";
            }
        }

        item one {
            out value;
            @FpNodePresentation {
                :>> label = "1";
                :>> role = "value";
                :>> laneId = "target2";
                :>> laneLabel = "codomain 2";
                :>> laneOrder = "2";
                :>> laneMemberOrder = "0";
            }
        }
        item twiceOne {
            in value;
            @FpNodePresentation {
                :>> label = "2";
                :>> role = "value";
                :>> laneId = "target2";
                :>> laneLabel = "codomain 2";
                :>> laneOrder = "2";
                :>> laneMemberOrder = "1";
            }
        }

        item unusedThree {
            @FpNodePresentation {
                :>> label = "3";
                :>> role = "value";
                :>> laneId = "target3";
                :>> laneLabel = "codomain 3";
                :>> laneOrder = "3";
                :>> laneMemberOrder = "1";
            }
        }

        item two {
            out value;
            @FpNodePresentation {
                :>> label = "2";
                :>> role = "value";
                :>> laneId = "target4";
                :>> laneLabel = "codomain 4";
                :>> laneOrder = "4";
                :>> laneMemberOrder = "0";
            }
        }
        item twiceTwo {
            in value;
            @FpNodePresentation {
                :>> label = "4";
                :>> role = "value";
                :>> laneId = "target4";
                :>> laneLabel = "codomain 4";
                :>> laneOrder = "4";
                :>> laneMemberOrder = "1";
            }
        }

        flow from zero.value to twiceZero.value { @FpEdgePresentation { :>> label = "double"; } }
        flow from one.value to twiceOne.value { @FpEdgePresentation { :>> label = "double"; } }
        flow from two.value to twiceTwo.value { @FpEdgePresentation { :>> label = "double"; } }
    }

    view diagram : FpActivityView {
        @FpViewPresentation {
            :>> alignLaneColumns = "true";
        }
        doc /* double: image versus codomain */
        expose Mapping;
        render fpActivityDiagram;
    }
}
