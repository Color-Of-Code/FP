// SysML v2 — Cont pure: implementation activity
// pure :: a ⟶ Cont r a   ≡   pure a = \k -> k a
//
// Build a continuation that immediately invokes its consumer k with a.
// "Just call the continuation" is the simplest possible continuation —
// no callback transformation, no early exit.

package ContPureImpl {
    private import FpDiagram::*;

    item def a;

    action def ApplyK {
        in  a  : a;
        out ca {   // = \k -> k a
            @FpNodePresentation {
                :>> typeLabel = "Cont r a";
            }
        }
    }

    action def ContPureProcess {
        item a0   : a {
            out value : a;
            @FpNodePresentation {
                :>> role = "value";
                :>> tooltip = "a0 — any plain value.";
            }
        }
        action wrap : ApplyK {
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = "ApplyK: build the function \\k -> k a0. The continuation k is applied directly to a0 — no extra control flow.";
            }
        }
        item ca {
            in value;
            @FpNodePresentation {
                :>> label = "Cont r a";
                :>> role = "type";
                :>> tooltip = "Cont r a = ((a ⟶ r) ⟶ r). When run with consumer k, evaluates k(a0). Identity element for Cont bind.";
            }
        }

        flow from a0.value to wrap.a;
        flow from wrap.ca to ca.value { @FpEdgePresentation { :>> label = "\\k -> k a0"; } }
    }
    view diagram : FpActivityView {
        @FpViewPresentation {
            :>> name = "pure";
        }
        doc /*pure :: a ⟶ Cont r a   (immediately call the continuation with a0) — also called: return*/
        expose ContPureProcess;
        render fpActivityDiagram;
    }
}

