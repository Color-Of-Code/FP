package ConstFunction {
    private import FpDiagram::*;

    part def const {
        port x {
            in value;
            @FpNodePresentation {
                :>> typeLabel = "a";
                :>> tooltip = "x : a — the value const returns";
            }
        }
        port y {
            in value;
            @FpNodePresentation {
                :>> typeLabel = "b";
                :>> tooltip = "y : b — accepted as an argument but not used";
            }
        }
        port result {
            out value;
            @FpNodePresentation {
                :>> typeLabel = "a";
                :>> tooltip = "result : a — the original x value";
            }
        }

        connection connect x to result { @FpEdgePresentation { :>> label = "returned unchanged"; } }
    }

    view diagram : FpIbdView {
        doc /*const :: a ⟶ b ⟶ a — returns x and does not use y*/
        expose const;
        render fpIbdDiagram;
    }
}
