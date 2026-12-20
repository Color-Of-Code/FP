package AdderClosure {
    private import FpDiagram::*;

    part def adder {
        port in n : Int {
            @FpNodePresentation {
                :>> tooltip = "n is supplied when adder is called.";
            }
        }
        port out result : "Int ⟶ Int" {
            @FpNodePresentation {
                :>> tooltip = "The returned function takes an Int and returns an Int.";
            }
        }

        part closure : "x ↦ x + n" {
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = "This closure remembers n and uses it when called with x.";
            }
            port in n : Int;
            port out _ : "Int ⟶ Int";
        }

        connection connect n to closure.n : "captured";
        connection connect closure._ to result;
    }

    view diagram : FpIbdView {
        @FpViewPresentation {
            :>> name = "adder";
        }
        doc /*adder :: Int ⟶ (Int ⟶ Int) — n is captured in the returned function*/
        expose adder;
        render fpIbdDiagram;
    }
}
