package BooleanType {
    private import FpDiagram::*;

    part def Bool {
        #FpNodePresentation { role = "value"; }
        part True : Bool;
        #FpNodePresentation { role = "value"; }
        part False : Bool;
    }

    view diagram : FpIbdView {
        doc /* Bool has exactly two values: True and False */
        expose Bool;
        render fpIbdDiagram;
    }
}
