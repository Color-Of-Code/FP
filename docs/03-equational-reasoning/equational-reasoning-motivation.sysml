package EquationalReasoningMotivation {
    private import FpDiagram::*;

    action def Tick {
        in before : Counter;
        out after : Counter;
        out result : Int;
    }

    action def Add {
        in right : Int;
        in left : Int;
        out _ : Int;
    }

    action def StatefulCalls {
        #FpNodePresentation { role = "value"; laneId = "state"; laneLabel = "Counter state"; laneOrder = "0"; laneMemberOrder = "0"; }
        item start : "counter 0";
        #FpNodePresentation { role = "function"; laneId = "state"; laneLabel = "Counter state"; laneOrder = "0"; laneMemberOrder = "1"; }
        action tick1 : Tick;
        #FpNodePresentation { role = "function"; laneId = "state"; laneLabel = "Counter state"; laneOrder = "0"; laneMemberOrder = "2"; }
        action tick2 : Tick;
        #FpNodePresentation { role = "value"; laneId = "state"; laneLabel = "Counter state"; laneOrder = "0"; laneMemberOrder = "4"; }
        item finish : "counter 2";
        #FpNodePresentation { role = "function"; laneId = "sum"; laneLabel = "Returned values"; laneOrder = "1"; laneMemberOrder = "3"; }
        action add : Add;
        #FpNodePresentation { role = "value"; laneId = "sum"; laneLabel = "Returned values"; laneOrder = "1"; laneMemberOrder = "4"; }
        item sum : "sum 3";

        flow from start to tick1;
        flow from tick1 to tick2 : "counter 1";
        flow from tick2 to finish;
        flow from tick2 to add : "value 2";
        flow from tick1 to add : "value 1";
        flow from add to sum;
    }

    #FpViewPresentation { alignLaneColumns = "true"; }
    view diagram : FpActivityView {
        doc /* tick() + tick(): counter 0 -> 1 -> 2; values 1 and 2 add to 3 */
        expose StatefulCalls;
        render fpActivityDiagram;
    }
}
