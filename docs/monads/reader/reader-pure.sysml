// SysML v2 — Reader pure: implementation activity
// pure :: a ⟶ Reader r a   ≡   pure a = \r -> a
//
// Build a Reader that ignores the environment r and returns a unchanged.
// This is precisely the constant function. Reader's pure must not consult
// r; doing so would couple the lifted value to the environment.

package ReaderPureImpl {
    private import FpDiagram::*;

    item def a;

    action def ConstReader {
        in  a  : a;
        out ra {   // = \r -> a
            @FpNodePresentation {
                :>> typeLabel = "Reader r a";
            }
        }
    }

    action def ReaderPureProcess {
        item a0   : a {
            out value : a;
            @FpNodePresentation {
                :>> role = "value";
                :>> tooltip = "a0 — any plain value.";
            }
        }
        action wrap : ConstReader {
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = "ConstReader: build the function \\r -> a0. The environment is accepted but never inspected.";
            }
        }
        item ra {
            in value;
            @FpNodePresentation {
                :>> label = "Reader r a";
                :>> role = "type";
                :>> tooltip = "Reader r a = (r ⟶ a). Always returns a0 regardless of which environment is supplied at run time.";
            }
        }

        flow from a0.value to wrap.a;
        flow from wrap.ra to ra.value { @FpEdgePresentation { :>> label = "\\r -> a0"; } }
    }
    view diagram : FpActivityView {
        @FpViewPresentation {
            :>> name = "pure";
        }
        doc /*pure :: a ⟶ Reader r a   (constant reader: ignore r, return a0) — also called: return*/
        expose ReaderPureProcess;
        render fpActivityDiagram;
    }
}

