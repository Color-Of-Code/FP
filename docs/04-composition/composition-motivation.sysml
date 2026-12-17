package CompositionLaws {
    private import FpDiagram::*;

    action def ApplyGrouping {
        in function : "Int ⟶ Int";
        in value : Int;
        out _ : Int;
    }

    action def Associativity {
        #FpNodePresentation { role = "hof"; tooltip = "For add1 x = x + 1, double x = x * 2, and square x = x * x."; }
        item leftExpression : "((square ∘ double) ∘ add1) : Int ⟶ Int";
        #FpNodePresentation { role = "hof"; tooltip = "The same input function values, grouped differently."; }
        item rightExpression : "(square ∘ (double ∘ add1)) : Int ⟶ Int";
        #FpNodePresentation { role = "value"; }
        item input : "3";
        #FpNodePresentation { role = "function"; tooltip = "Applying the left grouping to 3 gives 64."; }
        action left : ApplyGrouping;
        #FpNodePresentation { role = "value"; tooltip = "Both groupings produce the same result."; }
        item leftResult : "64";
        #FpNodePresentation { role = "function"; tooltip = "Applying the right grouping to the same input also gives 64."; }
        action right : ApplyGrouping;
        #FpNodePresentation { role = "value"; tooltip = "Both groupings produce the same result."; }
        item rightResult : "64";
        #FpNodePresentation { role = "function"; tooltip = "The outputs of both expressions are equal."; }
        item equal : "=";

        flow from leftExpression to left;
        flow from input to left;
        flow from left to leftResult;
        flow from rightExpression to right;
        flow from input to right;
        flow from right to rightResult;
        flow from leftResult to equal;
        flow from rightResult to equal;
    }

    view diagram : FpActivityView {
        doc /* Function composition is associative: both groupings give 64 */
        expose Associativity;
        render fpActivityDiagram;
    }
}
