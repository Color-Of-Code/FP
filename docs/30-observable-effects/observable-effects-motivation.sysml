package ObservableEffectsMotivation {
    private import FpDiagram::*;

    item def Boolean;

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
            out value;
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
        item naiveResult : Boolean { in value : Boolean; }

        action constantTime : ConstantTimeCompare {
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = "Accumulate differences across every byte without a secret-dependent early exit.";
            }
        }
        item constantResult : Boolean { in value : Boolean; }

        flow from pairs.value to naive.pairs;
        flow from naive.equal to naiveResult.value;
        flow from pairs.value to constantTime.pairs;
        flow from constantTime.equal to constantResult.value;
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
