package AdderClosure {
    private import FpDiagram::*;

    part def adder {
        #FpNodePresentation { tooltip = "n is supplied when adder is called."; }
        port in n : Int;
        #FpNodePresentation { tooltip = "The returned function takes an Int and returns an Int."; }
        port out result : "Int ⟶ Int";

        #FpNodePresentation { role = "function"; tooltip = "This closure remembers n and uses it when called with x."; }
        part closure : "x ↦ x + n" {
            port in n : Int;
            port out _ : "Int ⟶ Int";
        }

        connection connect n to closure.n : "captured";
        connection connect closure._ to result;
    }

    #FpViewPresentation { name = "adder"; }
    view diagram : FpIbdView {
        doc /*adder :: Int ⟶ (Int ⟶ Int) — n is captured in the returned function*/
        expose adder;
        render fpIbdDiagram;
    }
}
