package CompositionLaws {
    private import FpDiagram::*;

    action def Associativity {
        #FpNodePresentation { role = "value"; laneId = "left"; laneLabel = "(square ∘ double) ∘ add1"; laneOrder = "0"; laneMemberOrder = "0"; }
        item leftInput : "3";
        #FpNodePresentation { role = "value"; laneId = "left"; laneLabel = "(square ∘ double) ∘ add1"; laneOrder = "0"; laneMemberOrder = "1"; }
        item leftFour : "4";
        #FpNodePresentation { role = "value"; laneId = "left"; laneLabel = "(square ∘ double) ∘ add1"; laneOrder = "0"; laneMemberOrder = "2"; }
        item leftEight : "8";
        #FpNodePresentation { role = "value"; laneId = "left"; laneLabel = "(square ∘ double) ∘ add1"; laneOrder = "0"; laneMemberOrder = "3"; }
        item leftSixtyFour : "64";

        #FpNodePresentation { role = "function"; tooltip = "The results of the two groupings are equal."; laneId = "equality"; laneLabel = "Equality"; laneOrder = "1"; laneMemberOrder = "3"; }
        item equal : "=";

        #FpNodePresentation { role = "value"; laneId = "right"; laneLabel = "square ∘ (double ∘ add1)"; laneOrder = "2"; laneMemberOrder = "0"; }
        item rightInput : "3";
        #FpNodePresentation { role = "value"; laneId = "right"; laneLabel = "square ∘ (double ∘ add1)"; laneOrder = "2"; laneMemberOrder = "1"; }
        item rightFour : "4";
        #FpNodePresentation { role = "value"; laneId = "right"; laneLabel = "square ∘ (double ∘ add1)"; laneOrder = "2"; laneMemberOrder = "2"; }
        item rightEight : "8";
        #FpNodePresentation { role = "value"; laneId = "right"; laneLabel = "square ∘ (double ∘ add1)"; laneOrder = "2"; laneMemberOrder = "3"; }
        item rightSixtyFour : "64";

        flow from leftInput to leftFour : "add1";
        flow from leftFour to leftEight : "[double";
        flow from leftEight to leftSixtyFour : "square]";
        flow from rightInput to rightFour : "[add1";
        flow from rightFour to rightEight : "double]";
        flow from rightEight to rightSixtyFour : "square";
        flow from leftSixtyFour to equal;
        flow from rightSixtyFour to equal;
    }

    #FpViewPresentation { alignLaneColumns = "true"; }
    view diagram : FpActivityView {
        doc /* Both groupings apply add1, double, square to 3: 3 -> 4 -> 8 -> 64 */
        expose Associativity;
        render fpActivityDiagram;
    }
}
