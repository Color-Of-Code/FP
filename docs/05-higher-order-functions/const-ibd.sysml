package ConstFunction {
    private import FpDiagram::*;

    part def const {
        #FpNodePresentation { tooltip = "x : a — the value const returns"; }
        port in x : "a";
        #FpNodePresentation { tooltip = "y : b — accepted as an argument but not used"; }
        port in y : "b";
        #FpNodePresentation { tooltip = "result : a — the original x value"; }
        port out result : "a";

        connection connect x to result : "returned unchanged";
    }

    view diagram : FpIbdView {
        doc /*const :: a ⟶ b ⟶ a — returns x and does not use y*/
        expose const;
        render fpIbdDiagram;
    }
}
