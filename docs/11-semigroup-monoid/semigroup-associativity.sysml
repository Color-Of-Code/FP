package SemigroupAssociativity {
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
    action def Associativity {
        item x1 {
            out value;
            @FpNodePresentation {
                :>> label = "x = [1]";
                :>> laneId = "leftGrouping";
                :>> laneLabel = "(x <> y) <> z";
                :>> laneMemberOrder = "0";
            }
        }
        item y1 {
            out value;
            @FpNodePresentation {
                :>> label = "y = [2]";
                :>> laneId = "leftGrouping";
                :>> laneMemberOrder = "0";
            }
        }
        action xy : Combine {
            @FpNodePresentation {
                :>> label = "<>";
                :>> role = "function";
                :>> tooltip = "Combine x and y first.";
                :>> laneId = "leftGrouping";
                :>> laneMemberOrder = "1";
            }
        }
        item xy1 {
            inout value;
            @FpNodePresentation {
                :>> label = "[1, 2]";
                :>> laneId = "leftGrouping";
                :>> laneMemberOrder = "2";
            }
        }
        item z1 {
            out value;
            @FpNodePresentation {
                :>> label = "z = [3]";
                :>> laneId = "leftGrouping";
                :>> laneMemberOrder = "2";
            }
        }
        action xyz : Combine {
            @FpNodePresentation {
                :>> label = "<>";
                :>> role = "function";
                :>> tooltip = "Then combine the result with z.";
                :>> laneId = "leftGrouping";
                :>> laneMemberOrder = "3";
            }
        }
        item leftResult {
            inout value;
            @FpNodePresentation {
                :>> label = "[1, 2, 3]";
                :>> laneId = "leftGrouping";
                :>> laneMemberOrder = "4";
            }
        }
        item same {
            in value;
            @FpNodePresentation {
                :>> label = "=";
                :>> role = "function";
                :>> tooltip = "Both groupings produce the same result.";
                :>> laneId = "leftGrouping";
                :>> laneMemberOrder = "5";
            }
        }
        item y2 {
            out value;
            @FpNodePresentation {
                :>> label = "y = [2]";
                :>> laneId = "rightGrouping";
                :>> laneLabel = "x <> (y <> z)";
                :>> laneMemberOrder = "0";
            }
        }
        item z2 {
            out value;
            @FpNodePresentation {
                :>> label = "z = [3]";
                :>> laneId = "rightGrouping";
                :>> laneMemberOrder = "0";
            }
        }
        action yz : Combine {
            @FpNodePresentation {
                :>> label = "<>";
                :>> role = "function";
                :>> tooltip = "Combine y and z first.";
                :>> laneId = "rightGrouping";
                :>> laneMemberOrder = "1";
            }
        }
        item x2 {
            out value;
            @FpNodePresentation {
                :>> label = "x = [1]";
                :>> laneId = "rightGrouping";
                :>> laneMemberOrder = "2";
            }
        }
        item yz2 {
            inout value;
            @FpNodePresentation {
                :>> label = "[2, 3]";
                :>> laneId = "rightGrouping";
                :>> laneMemberOrder = "2";
            }
        }
        action xyz2 : Combine {
            @FpNodePresentation {
                :>> label = "<>";
                :>> role = "function";
                :>> tooltip = "Then combine x with the result.";
                :>> laneId = "rightGrouping";
                :>> laneMemberOrder = "3";
            }
        }
        item rightResult {
            inout value;
            @FpNodePresentation {
                :>> label = "[1, 2, 3]";
                :>> laneId = "rightGrouping";
                :>> laneMemberOrder = "4";
            }
        }

        flow from x1.value to xy.left;
        flow from y1.value to xy.right;
        flow from xy._ to xy1.value;
        flow from xy1.value to xyz.left;
        flow from z1.value to xyz.right;
        flow from xyz._ to leftResult.value;
        flow from leftResult.value to same.value;
        flow from y2.value to yz.left;
        flow from z2.value to yz.right;
        flow from yz._ to yz2.value;
        flow from x2.value to xyz2.left;
        flow from yz2.value to xyz2.right;
        flow from xyz2._ to rightResult.value;
        flow from rightResult.value to same.value;
    }

    view diagram : FpActivityView {
        @FpViewPresentation { :>> alignLaneColumns = "true"; }
        doc /* Semigroup associativity law */
        expose Associativity;
        render fpActivityDiagram;
    }
}
