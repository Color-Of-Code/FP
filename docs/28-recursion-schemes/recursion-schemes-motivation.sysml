package RecursionSchemesMotivation {
    private import FpDiagram::*;

    action def Cata {
        in  expr : "Fix ExprF";
        in  algebra : "ExprF Int -> Int";
        out result : Int;
    }

    action def EvaluateWithCata {
        item expr : "Fix ExprF" {
            @FpNodePresentation {
                :>> role = "type";
                :>> tooltip = "The recursive expression contains the shape and child expressions.";
            }
        }
        item evalAlg : "ExprF Int -> Int" {
            @FpNodePresentation {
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
