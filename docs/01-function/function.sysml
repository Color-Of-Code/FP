package FunctionMapping {
    private import FpDiagram::*;

    action def Mapping {
        item zero {
            out value;
            @FpNodePresentation {
                :>> label = "0";
                :>> role = "value";
                :>> laneId = "domain";
                :>> laneLabel = "Domain (inputs)";
                :>> laneOrder = "0";
            }
        }
        item twiceZero {
            in value;
            @FpNodePresentation {
                :>> label = "0";
                :>> role = "value";
                :>> laneId = "codomain";
                :>> laneLabel = "Codomain (allowed outputs)";
                :>> laneOrder = "1";
            }
        }

        item unusedOne {
            @FpNodePresentation {
                :>> label = "1";
                :>> role = "value";
                :>> laneId = "codomain";
            }
        }

        item one {
            out value;
            @FpNodePresentation {
                :>> label = "1";
                :>> role = "value";
                :>> laneId = "domain";
                :>> laneMemberOrder = "2";
            }
        }
        item twiceOne {
            in value;
            @FpNodePresentation {
                :>> label = "2";
                :>> role = "value";
                :>> laneId = "codomain";
            }
        }

        item unusedThree {
            @FpNodePresentation {
                :>> label = "3";
                :>> role = "value";
                :>> laneId = "codomain";
            }
        }

        item two {
            out value;
            @FpNodePresentation {
                :>> label = "2";
                :>> role = "value";
                :>> laneId = "domain";
                :>> laneMemberOrder = "4";
            }
        }
        item twiceTwo {
            in value;
            @FpNodePresentation {
                :>> label = "4";
                :>> role = "value";
                :>> laneId = "codomain";
            }
        }

        flow from zero.value to twiceZero.value { @FpEdgePresentation { :>> label = "double"; } }
        flow from one.value to twiceOne.value { @FpEdgePresentation { :>> label = "double"; } }
        flow from two.value to twiceTwo.value { @FpEdgePresentation { :>> label = "double"; } }
    }

    view diagram : FpActivityView {
        @FpViewPresentation {
            :>> direction = "TB";
            :>> alignLaneColumns = "true";
        }
        doc /* double: image versus codomain */
        expose Mapping;
        render fpActivityDiagram;
    }
}
