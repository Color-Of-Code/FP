package IntegerValue {
    private import FpDiagram::*;

    part def Membership {
        part value {
            @FpNodePresentation {
                :>> typeLabel = "3";
                :>> role = "value";
            }
        }
        part Integer {
            @FpNodePresentation {
                :>> typeLabel = "{…, −1, 0, 1, 2, 3, 4, …}";
                :>> role = "type";
            }
        }

        connection connect value to Integer { @FpEdgePresentation { :>> label = "belongs to (∈)"; } }
    }

    view diagram : FpIbdView {
        doc /* 3 is one of the infinitely many integers */
        expose Membership;
        render fpIbdDiagram;
    }
}
