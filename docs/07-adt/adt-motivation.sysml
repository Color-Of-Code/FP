package AdtMotivation {
    private import FpDiagram::*;

    action def SafeDivideCall {
        out result {
            @FpNodePresentation { :>> label = ""; }
        }
    }

    action def DivisionOutcomes {
        action zeroDivisor : SafeDivideCall {
            @FpNodePresentation {
                :>> label = "safeDivide 10 0";
                :>> laneId = "absent";
                :>> laneLabel = "Zero divisor";
            }
        }
        item nothing {
            in value;
            @FpNodePresentation {
                :>> label = "Nothing";
                :>> role = "value";
                :>> laneId = "absent";
            }
        }

        action nonzeroDivisor : SafeDivideCall {
            @FpNodePresentation {
                :>> label = "safeDivide 10 2";
                :>> laneId = "present";
                :>> laneLabel = "Nonzero divisor";
            }
        }
        item justFive {
            in value;
            @FpNodePresentation {
                :>> label = "Just 5";
                :>> role = "value";
                :>> laneId = "present";
            }
        }

        flow from zeroDivisor.result to nothing.value;
        flow from nonzeroDivisor.result to justFive.value;
    }

    view diagram : FpActivityView {
        @FpViewPresentation { :>> alignLaneColumns = "true"; }
        doc /* safeDivide returns Nothing or Just a quotient */
        expose DivisionOutcomes;
        render fpActivityDiagram;
    }
}
