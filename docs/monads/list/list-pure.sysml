// SysML v2 — List pure: implementation activity
// pure :: a ⟶ List a
//
// Singleton list: pure x = [x]. The unit element of List bind.
// Wrapping in [] (empty list) would violate the left-identity law:
// pure a >>= f must equal f a, but [] >>= f = [].

package ListPureImpl {
    private import FpDiagram::*;

    item def a;

    action def Singleton {
        in  a    : a;
        out list {   // exactly one element
            @FpNodePresentation {
                :>> typeLabel = "List a";
            }
        }
    }

    action def ListPureProcess {
        item a0       : a {
            out value : a;
            @FpNodePresentation {
                :>> role = "value";
                :>> tooltip = "a0 — any plain value.";
            }
        }
        action wrap     : Singleton {
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = "Singleton: produce the one-element list [a0]. The empty list would absorb every subsequent bind and break left identity.";
            }
        }
        item listOut {
            in value;
            @FpNodePresentation {
                :>> label = "List a";
                :>> role = "type";
                :>> tooltip = "[a0] : List a — exactly one element. List pure is NOT the empty list.";
            }
        }

        flow from a0.value to wrap.a;
        flow from wrap.list to listOut.value { @FpEdgePresentation { :>> label = "[a0]"; } }
    }
    view diagram : FpActivityView {
        @FpViewPresentation {
            :>> name = "pure";
        }
        doc /*pure :: a ⟶ List a   (singleton list [a0], not the empty list) — also called: return, of, single*/
        expose ListPureProcess;
        render fpActivityDiagram;
    }
}

