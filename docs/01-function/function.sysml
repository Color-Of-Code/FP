package FunctionMapping {
    private import FpDiagram::*;

    action def Mapping {
        #FpNodePresentation { role = "value"; laneId = "target0"; laneLabel = "codomain 0"; laneOrder = "0"; laneMemberOrder = "0"; }
        item zero : "0";
        #FpNodePresentation { role = "value"; laneId = "target0"; laneLabel = "codomain 0"; laneOrder = "0"; laneMemberOrder = "1"; }
        item twiceZero : "0";

        #FpNodePresentation { role = "value"; laneId = "target1"; laneLabel = "codomain 1"; laneOrder = "1"; laneMemberOrder = "1"; }
        item unusedOne : "1";

        #FpNodePresentation { role = "value"; laneId = "target2"; laneLabel = "codomain 2"; laneOrder = "2"; laneMemberOrder = "0"; }
        item one : "1";
        #FpNodePresentation { role = "value"; laneId = "target2"; laneLabel = "codomain 2"; laneOrder = "2"; laneMemberOrder = "1"; }
        item twiceOne : "2";

        #FpNodePresentation { role = "value"; laneId = "target3"; laneLabel = "codomain 3"; laneOrder = "3"; laneMemberOrder = "1"; }
        item unusedThree : "3";

        #FpNodePresentation { role = "value"; laneId = "target4"; laneLabel = "codomain 4"; laneOrder = "4"; laneMemberOrder = "0"; }
        item two : "2";
        #FpNodePresentation { role = "value"; laneId = "target4"; laneLabel = "codomain 4"; laneOrder = "4"; laneMemberOrder = "1"; }
        item twiceTwo : "4";

        flow from zero to twiceZero : "double";
        flow from one to twiceOne : "double";
        flow from two to twiceTwo : "double";
    }

    #FpViewPresentation { alignLaneColumns = "true"; }
    view diagram : FpActivityView {
        doc /* double: image versus codomain */
        expose Mapping;
        render fpActivityDiagram;
    }
}
