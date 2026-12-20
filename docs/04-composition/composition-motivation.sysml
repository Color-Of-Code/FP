package CompositionLaws {
    private import FpDiagram::*;

    action def Associativity {
        item leftInput {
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
            @FpNodePresentation {
                :>> label = "64";
                :>> role = "value";
                :>> laneId = "right";
                :>> laneLabel = "square ∘ (double ∘ add1)";
                :>> laneOrder = "2";
                :>> laneMemberOrder = "3";
            }
        }

        flow from leftInput to leftFour : "add1";
        flow from leftFour to leftEight : "[double";
        flow from leftEight to leftSixtyFour : "square]";
        flow from rightInput to rightFour : "[add1";
        flow from rightFour to rightEight : "double]";
        flow from rightEight to rightSixtyFour : "square";
        flow from leftSixtyFour to equal;
        flow from rightSixtyFour to equal;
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
