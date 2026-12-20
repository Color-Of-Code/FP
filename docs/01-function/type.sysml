package BooleanType {
    private import FpDiagram::*;

    part def Bool {
        part True : Bool {
            @FpNodePresentation {
                :>> role = "value";
            }
        }
        part False : Bool {
            @FpNodePresentation {
                :>> role = "value";
            }
        }
    }

    view diagram : FpIbdView {
        doc /* Bool has exactly two values: True and False */
        expose Bool;
        render fpIbdDiagram;
    }
}
