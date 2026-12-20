package FoldMotivation {
    private import FpDiagram::*;

    item def Int;

    action def HandWrittenSum {
        in  xs {
            @FpNodePresentation {
                :>> typeLabel = "List Int";
            }
        }
        out sum : Int;
    }

    action def FoldSum {
        in  xs {
            @FpNodePresentation {
                :>> typeLabel = "List Int";
            }
        }
        in  f {
            @FpNodePresentation {
                :>> typeLabel = "Int -> Int -> Int";
            }
        }
        in  z  : Int;
        out sum : Int;
    }

    action def SumComparison {
        item xs {
            out value;
            @FpNodePresentation {
                :>> label = "List Int";
                :>> role = "type";
            }
        }
        action manual : HandWrittenSum {
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = "A dedicated loop repeats the traversal for this aggregation.";
            }
        }
        item manualSum : Int { in value : Int; }

        item plus {
            out value;
            @FpNodePresentation {
                :>> label = "Int -> Int -> Int";
                :>> role = "hof";
                :>> tooltip = "(+) combines the accumulator with each list element.";
            }
        }
        item zero : Int {
            out value : Int;
            @FpNodePresentation {
                :>> role = "value";
            }
        }
        action fold : FoldSum {
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = "fold reuses the traversal and supplies only the combining function and initial value.";
            }
        }
        item foldSum : Int { in value : Int; }

        flow from xs.value to manual.xs;
        flow from manual.sum to manualSum.value;
        flow from xs.value to fold.xs;
        flow from plus.value to fold.f;
        flow from zero.value to fold.z;
        flow from fold.sum to foldSum.value;
    }

    view diagram : FpActivityView {
        @FpViewPresentation {
            :>> name = "fold";
            :>> direction = "LR";
        }
        doc /*fold motivation*/
        expose SumComparison;
        render fpActivityDiagram;
    }
}
