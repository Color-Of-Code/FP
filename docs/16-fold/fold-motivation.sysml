package FoldMotivation {
    private import FpDiagram::*;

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
        item manualSum : Int;

        item plus {
            @FpNodePresentation {
                :>> label = "Int -> Int -> Int";
                :>> role = "hof";
                :>> tooltip = "(+) combines the accumulator with each list element.";
            }
        }
        item zero : Int {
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
        item foldSum : Int;

        flow from xs to manual;
        flow from manual to manualSum;
        flow from xs to fold;
        flow from plus to fold;
        flow from zero to fold;
        flow from fold to foldSum;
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
