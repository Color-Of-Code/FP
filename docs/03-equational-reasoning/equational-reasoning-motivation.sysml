package EquationalReasoningMotivation {
    private import FpDiagram::*;

    item def Counter;
    item def Int;

    action def Tick {
        in before : Counter;
        out 'after' : Counter;
        out result : Int;
    }

    action def Add {
        in right : Int;
        in left : Int;
        out _ : Int {
            @FpNodePresentation {
                :>> label = "";
            }
        }
    }

    action def StatefulCalls {
        item start {
            out value;
            @FpNodePresentation {
                :>> label = "counter 0";
                :>> role = "value";
                :>> laneId = "state";
                :>> laneLabel = "Counter state";
                :>> laneOrder = "0";
                :>> laneMemberOrder = "0";
            }
        }
        action tick1 : Tick {
            @FpNodePresentation {
                :>> role = "function";
                :>> laneId = "state";
                :>> laneLabel = "Counter state";
                :>> laneOrder = "0";
                :>> laneMemberOrder = "1";
            }
        }
        action tick2 : Tick {
            @FpNodePresentation {
                :>> role = "function";
                :>> laneId = "state";
                :>> laneLabel = "Counter state";
                :>> laneOrder = "0";
                :>> laneMemberOrder = "2";
            }
        }
        item finish {
            in value;
            @FpNodePresentation {
                :>> label = "counter 2";
                :>> role = "value";
                :>> laneId = "state";
                :>> laneLabel = "Counter state";
                :>> laneOrder = "0";
                :>> laneMemberOrder = "4";
            }
        }
        action add : Add {
            @FpNodePresentation {
                :>> role = "function";
                :>> laneId = "sum";
                :>> laneLabel = "Returned values";
                :>> laneOrder = "1";
                :>> laneMemberOrder = "3";
            }
        }
        item sum {
            in value;
            @FpNodePresentation {
                :>> label = "sum 3";
                :>> role = "value";
                :>> laneId = "sum";
                :>> laneLabel = "Returned values";
                :>> laneOrder = "1";
                :>> laneMemberOrder = "4";
            }
        }

        flow from start.value to tick1.before;
        flow from tick1.'after' to tick2.before { @FpEdgePresentation { :>> label = "counter 1"; } }
        flow from tick2.'after' to finish.value;
        flow from tick2.result to add.right { @FpEdgePresentation { :>> label = "value 2"; } }
        flow from tick1.result to add.left { @FpEdgePresentation { :>> label = "value 1"; } }
        flow from add._ to sum.value;
    }

    view diagram : FpActivityView {
        @FpViewPresentation {
            :>> alignLaneColumns = "true";
        }
        doc /* tick() + tick(): counter 0 -> 1 -> 2; values 1 and 2 add to 3 */
        expose StatefulCalls;
        render fpActivityDiagram;
    }
}
