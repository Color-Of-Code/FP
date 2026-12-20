package FunctionTotality {
    private import FpDiagram::*;

    action def Comparison {
        item zero {
            out value;
            @FpNodePresentation {
                :>> label = "x = 0";
                :>> role = "value";
                :>> laneId = "input0";
                :>> laneLabel = "Input 0";
                :>> laneOrder = "0";
                :>> laneMemberOrder = "1";
            }
        }
        item twiceZero {
            in value;
            @FpNodePresentation {
                :>> label = "0";
                :>> role = "value";
                :>> laneId = "input0";
                :>> laneLabel = "Input 0";
                :>> laneOrder = "0";
                :>> laneMemberOrder = "0";
            }
        }
        item missing {
            in value;
            @FpNodePresentation {
                :>> label = "undefined";
                :>> role = "value";
                :>> laneId = "input0";
                :>> laneLabel = "Input 0";
                :>> laneOrder = "0";
                :>> laneMemberOrder = "2";
            }
        }

        item one {
            out value;
            @FpNodePresentation {
                :>> label = "x = 1";
                :>> role = "value";
                :>> laneId = "input1";
                :>> laneLabel = "Input 1";
                :>> laneOrder = "1";
                :>> laneMemberOrder = "1";
            }
        }
        item twiceOne {
            in value;
            @FpNodePresentation {
                :>> label = "2";
                :>> role = "value";
                :>> laneId = "input1";
                :>> laneLabel = "Input 1";
                :>> laneOrder = "1";
                :>> laneMemberOrder = "0";
            }
        }
        item divideByOne {
            in value;
            @FpNodePresentation {
                :>> label = "2";
                :>> role = "value";
                :>> laneId = "input1";
                :>> laneLabel = "Input 1";
                :>> laneOrder = "1";
                :>> laneMemberOrder = "2";
            }
        }

        item two {
            out value;
            @FpNodePresentation {
                :>> label = "x = 2";
                :>> role = "value";
                :>> laneId = "input2";
                :>> laneLabel = "Input 2";
                :>> laneOrder = "2";
                :>> laneMemberOrder = "1";
            }
        }
        item twiceTwo {
            in value;
            @FpNodePresentation {
                :>> label = "4";
                :>> role = "value";
                :>> laneId = "input2";
                :>> laneLabel = "Input 2";
                :>> laneOrder = "2";
                :>> laneMemberOrder = "0";
            }
        }
        item divideByTwo {
            in value;
            @FpNodePresentation {
                :>> label = "1";
                :>> role = "value";
                :>> laneId = "input2";
                :>> laneLabel = "Input 2";
                :>> laneOrder = "2";
                :>> laneMemberOrder = "2";
            }
        }

        flow from zero.value to twiceZero.value { @FpEdgePresentation { :>> label = "double x"; } }
        flow from zero.value to missing.value { @FpEdgePresentation { :>> label = "2 div x"; } }
        flow from one.value to twiceOne.value { @FpEdgePresentation { :>> label = "double x"; } }
        flow from one.value to divideByOne.value { @FpEdgePresentation { :>> label = "2 div x"; } }
        flow from two.value to twiceTwo.value { @FpEdgePresentation { :>> label = "double x"; } }
        flow from two.value to divideByTwo.value { @FpEdgePresentation { :>> label = "2 div x"; } }
    }

    view diagram : FpActivityView {
        @FpViewPresentation {
            :>> alignLaneColumns = "true";
        }
        doc /* On inputs 0, 1 and 2, double is total but 2 div x is undefined at 0 */
        expose Comparison;
        render fpActivityDiagram;
    }
}
