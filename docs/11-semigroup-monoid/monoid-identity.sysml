package MonoidIdentity {
    private import FpDiagram::*;

    action def Combine {
        in left;
        in right;
        out _ {
            @FpNodePresentation {
                :>> label = "";
            }
        }
    }
    action def Identity {
        item empty1 {
            out value;
            @FpNodePresentation {
                :>> label = "mempty = []";
                :>> laneId = "leftIdentity";
                :>> laneLabel = "mempty <> x";
                :>> laneMemberOrder = "0";
            }
        }
        item x1 {
            out value;
            @FpNodePresentation {
                :>> label = "x = [1]";
                :>> laneId = "leftIdentity";
                :>> laneMemberOrder = "0";
            }
        }
        action emptyX : Combine {
            @FpNodePresentation {
                :>> label = "<>";
                :>> role = "function";
                :>> tooltip = "Combine mempty with x.";
                :>> laneId = "leftIdentity";
                :>> laneMemberOrder = "1";
            }
        }
        item leftResult {
            in value;
            @FpNodePresentation {
                :>> label = "[1] = x";
                :>> laneId = "leftIdentity";
                :>> laneMemberOrder = "2";
            }
        }
        item x2 {
            out value;
            @FpNodePresentation {
                :>> label = "x = [1]";
                :>> laneId = "rightIdentity";
                :>> laneLabel = "x <> mempty";
                :>> laneMemberOrder = "0";
            }
        }
        item empty2 {
            out value;
            @FpNodePresentation {
                :>> label = "mempty = []";
                :>> laneId = "rightIdentity";
                :>> laneMemberOrder = "0";
            }
        }
        action xEmpty : Combine {
            @FpNodePresentation {
                :>> label = "<>";
                :>> role = "function";
                :>> tooltip = "Combine x with mempty.";
                :>> laneId = "rightIdentity";
                :>> laneMemberOrder = "1";
            }
        }
        item rightResult {
            in value;
            @FpNodePresentation {
                :>> label = "[1] = x";
                :>> laneId = "rightIdentity";
                :>> laneMemberOrder = "2";
            }
        }

        flow from empty1.value to emptyX.left;
        flow from x1.value to emptyX.right;
        flow from emptyX._ to leftResult.value;
        flow from x2.value to xEmpty.left;
        flow from empty2.value to xEmpty.right;
        flow from xEmpty._ to rightResult.value;
    }

    view diagram : FpActivityView {
        @FpViewPresentation { :>> alignLaneColumns = "true"; }
        doc /* Monoid left and right identity laws */
        expose Identity;
        render fpActivityDiagram;
    }
}
