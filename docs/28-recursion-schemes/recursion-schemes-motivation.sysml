package RecursionSchemesMotivation {
    private import FpDiagram::*;

    item def Int;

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
            out value;
            @FpNodePresentation {
                :>> label = "Fix ExprF";
                :>> role = "type";
                :>> tooltip = "The recursive expression contains the shape and child expressions.";
            }
        }
        item evalAlg {
            out value;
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
        item value : Int { in value : Int; }

        flow from expr.value to cata.expr;
        flow from evalAlg.value to cata.algebra;
        flow from cata.result to value.value;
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
