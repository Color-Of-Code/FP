package AdderClosure {
    private import FpDiagram::*;

    part def adder {
        port n {
            in value : ScalarValues::Integer;
            @FpNodePresentation {
                :>> typeLabel = "Int";
                :>> tooltip = "n is supplied when adder is called.";
            }
        }
        port result {
            out value;
            @FpNodePresentation {
                :>> typeLabel = "Int ⟶ Int";
                :>> tooltip = "The returned function takes an Int and returns an Int.";
            }
        }

        part closure {
            @FpNodePresentation {
                :>> typeLabel = "x ↦ x + n";
                :>> role = "function";
                :>> tooltip = "This closure remembers n and uses it when called with x.";
            }
            port n {
                in value : ScalarValues::Integer;
                @FpNodePresentation { :>> typeLabel = "Int"; }
            }
            port _ {
                out value;
                @FpNodePresentation {
                    :>> typeLabel = "Int ⟶ Int";
                    :>> label = "";
                }
            }
        }

        connection connect n to closure.n { @FpEdgePresentation { :>> label = "captured"; } }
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
