package ObservableEffectsMotivation {
    private import FpDiagram::*;

    action def NaiveCompare {
        in  pairs {
            @FpNodePresentation {
                :>> typeLabel = "Byte Pairs";
            }
        }
        out equal : Boolean;
    }

    action def ConstantTimeCompare {
        in  pairs {
            @FpNodePresentation {
                :>> typeLabel = "Byte Pairs";
            }
        }
        out equal : Boolean;
    }

    action def ComparisonTiming {
        item pairs {
            @FpNodePresentation {
                :>> label = "Byte Pairs";
            }
        }
        action naive : NaiveCompare {
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = "A short-circuiting comparison stops at the first mismatch.";
            }
        }
        item naiveResult : Boolean;

        action constantTime : ConstantTimeCompare {
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = "Accumulate differences across every byte without a secret-dependent early exit.";
            }
        }
        item constantResult : Boolean;

        flow from pairs to naive;
        flow from naive to naiveResult;
        flow from pairs to constantTime;
        flow from constantTime to constantResult;
    }

    view diagram : FpActivityView {
        @FpViewPresentation {
            :>> name = "comparison timing";
            :>> direction = "LR";
        }
        doc /*observable effects motivation*/
        expose ComparisonTiming;
        render fpActivityDiagram;
    }
}
