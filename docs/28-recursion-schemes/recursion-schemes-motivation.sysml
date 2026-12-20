package RecursionSchemesMotivation {
    private import FpDiagram::*;

    action def Cata {
        in  expr {
            @FpNodePresentation {
                :>> typeLabel = "Fix ExprF";
            }
        }
        in  algebra {
            @FpNodePresentation {
                :>> typeLabel = "ExprF Int -> Int";
            }
        }
        out result : Int;
    }

    action def EvaluateWithCata {
        item expr {
            @FpNodePresentation {
                :>> label = "Fix ExprF";
                :>> role = "type";
                :>> tooltip = "The recursive expression contains the shape and child expressions.";
            }
        }
        item evalAlg {
            @FpNodePresentation {
                :>> label = "ExprF Int -> Int";
                :>> role = "hof";
                :>> tooltip = "evalAlg handles one ExprF layer after the recursive children have been folded.";
            }
        }
        action cata : Cata {
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = "cata owns the traversal; the algebra contains no recursive calls.";
            }
        }
        item value : Int;

        flow from expr to cata;
        flow from evalAlg to cata;
        flow from cata to value;
    }

    view diagram : FpActivityView {
        @FpViewPresentation {
            :>> name = "cata";
            :>> direction = "LR";
        }
        doc /*recursion schemes motivation*/
        expose EvaluateWithCata;
        render fpActivityDiagram;
    }
}
