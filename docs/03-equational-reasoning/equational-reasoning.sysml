package EquationalReasoning {
    private import FpDiagram::*;

    part def Reduction {
        #FpNodePresentation { role = "value"; tooltip = "Only the square-bracketed inner expression changes."; }
        part rewrite : "double ([double 3]) = double ([3 + 3])";
    }

    view diagram : FpIbdView {
        doc /* Replacing the inner double 3 with 3 + 3 leaves the outer call unchanged */
        expose Reduction;
        render fpIbdDiagram;
    }
}
