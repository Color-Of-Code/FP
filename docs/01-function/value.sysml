package IntegerValue {
    private import FpDiagram::*;

    part def Membership {
        part value : "3" {
            @FpNodePresentation {
                :>> role = "value";
            }
        }
        part Integer : "{…, −1, 0, 1, 2, 3, 4, …}" {
            @FpNodePresentation {
                :>> role = "type";
            }
        }

        connection connect value to Integer : "belongs to (∈)";
    }

    view diagram : FpIbdView {
        doc /* 3 is one of the infinitely many integers */
        expose Membership;
        render fpIbdDiagram;
    }
}
