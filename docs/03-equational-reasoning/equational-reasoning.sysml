package EquationalReasoning {
    private import FpDiagram::*;

    part def Reduction {
        #FpNodePresentation { role = "value"; }
        part e1 : "double (double 3)";
        #FpNodePresentation { role = "value"; }
        part e2 : "double (3 + 3)";
        #FpNodePresentation { role = "value"; }
        part e3 : "double 6";
        #FpNodePresentation { role = "value"; }
        part e4 : "6 + 6";
        #FpNodePresentation { role = "value"; }
        part e5 : "12";

        connection connect e1 to e2 : "=";
        connection connect e2 to e3 : "=";
        connection connect e3 to e4 : "=";
        connection connect e4 to e5 : "=";
    }

    view diagram : FpIbdView {
        doc /* Equal steps: double (double 3) = 12 */
        expose Reduction;
        render fpIbdDiagram;
    }
}
