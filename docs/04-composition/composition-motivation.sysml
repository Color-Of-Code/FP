package CompositionLaws {
    private import FpDiagram::*;

    action def Associativity {
        item leftInput {
            out value;
            @FpNodePresentation {
                :>> label = "3";
                :>> role = "value";
                :>> laneId = "left";
                :>> laneLabel = "(square ∘ double) ∘ add1";
                :>> laneOrder = "0";
                :>> laneMemberOrder = "0";
            }
        }
        item leftFour {
            inout value;
            @FpNodePresentation {
                :>> label = "4";
                :>> role = "value";
                :>> laneId = "left";
                :>> laneLabel = "(square ∘ double) ∘ add1";
                :>> laneOrder = "0";
                :>> laneMemberOrder = "1";
            }
        }
        item leftEight {
            inout value;
            @FpNodePresentation {
                :>> label = "8";
                :>> role = "value";
                :>> laneId = "left";
                :>> laneLabel = "(square ∘ double) ∘ add1";
                :>> laneOrder = "0";
                :>> laneMemberOrder = "2";
            }
        }
        item leftSixtyFour {
            inout value;
            @FpNodePresentation {
                :>> label = "64";
                :>> role = "value";
                :>> laneId = "left";
                :>> laneLabel = "(square ∘ double) ∘ add1";
                :>> laneOrder = "0";
                :>> laneMemberOrder = "3";
            }
        }

        item equal {
            in value;
            @FpNodePresentation {
                :>> label = "=";
                :>> role = "function";
                :>> tooltip = "The results of the two groupings are equal.";
                :>> laneId = "equality";
                :>> laneLabel = "Equality";
                :>> laneOrder = "1";
                :>> laneMemberOrder = "3";
            }
        }

        item rightInput {
            out value;
            @FpNodePresentation {
                :>> label = "3";
                :>> role = "value";
                :>> laneId = "right";
                :>> laneLabel = "square ∘ (double ∘ add1)";
                :>> laneOrder = "2";
                :>> laneMemberOrder = "0";
            }
        }
        item rightFour {
            inout value;
            @FpNodePresentation {
                :>> label = "4";
                :>> role = "value";
                :>> laneId = "right";
                :>> laneLabel = "square ∘ (double ∘ add1)";
                :>> laneOrder = "2";
                :>> laneMemberOrder = "1";
            }
        }
        item rightEight {
            inout value;
            @FpNodePresentation {
                :>> label = "8";
                :>> role = "value";
                :>> laneId = "right";
                :>> laneLabel = "square ∘ (double ∘ add1)";
                :>> laneOrder = "2";
                :>> laneMemberOrder = "2";
            }
        }
        item rightSixtyFour {
            inout value;
            @FpNodePresentation {
                :>> label = "64";
                :>> role = "value";
                :>> laneId = "right";
                :>> laneLabel = "square ∘ (double ∘ add1)";
                :>> laneOrder = "2";
                :>> laneMemberOrder = "3";
            }
        }

        flow from leftInput.value to leftFour.value { @FpEdgePresentation { :>> label = "add1"; } }
        flow from leftFour.value to leftEight.value { @FpEdgePresentation { :>> label = "[double"; } }
        flow from leftEight.value to leftSixtyFour.value { @FpEdgePresentation { :>> label = "square]"; } }
        flow from rightInput.value to rightFour.value { @FpEdgePresentation { :>> label = "[add1"; } }
        flow from rightFour.value to rightEight.value { @FpEdgePresentation { :>> label = "double]"; } }
        flow from rightEight.value to rightSixtyFour.value { @FpEdgePresentation { :>> label = "square"; } }
        flow from leftSixtyFour.value to equal.value;
        flow from rightSixtyFour.value to equal.value;
    }

    view diagram : FpActivityView {
        @FpViewPresentation {
            :>> alignLaneColumns = "true";
        }
        doc /* Both groupings apply add1, double, square to 3: 3 -> 4 -> 8 -> 64 */
        expose Associativity;
        render fpActivityDiagram;
    }
}
