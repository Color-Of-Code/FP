package IntegerValue {
    private import FpDiagram::*;

    part def Membership {
        #FpNodePresentation { role = "value"; }
        part value : "3";
        #FpNodePresentation { role = "type"; }
        part Integer : "{…, −1, 0, 1, 2, 3, 4, …}";

        connection connect value to Integer : "belongs to (∈)";
    }

    view diagram : FpIbdView {
        doc /* 3 is one of the infinitely many integers */
        expose Membership;
        render fpIbdDiagram;
    }
}
