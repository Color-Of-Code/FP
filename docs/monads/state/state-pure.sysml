// SysML v2 — State pure: implementation activity
// pure :: a ⟶ State s a   ≡   pure a = \s -> (a, s)
//
// Build a state computation that returns a unchanged AND leaves the state
// untouched. The state passes straight through. Modifying s here would
// break the left-identity law.

package StatePureImpl {
    private import FpDiagram::*;

    item def a;

    action def IdentityState {
        in  a  : a;
        out sa {   // = \s -> (a, s)
            @FpNodePresentation {
                :>> typeLabel = "State s a";
            }
        }
    }

    action def StatePureProcess {
        item a0   : a {
            out value : a;
            @FpNodePresentation {
                :>> role = "value";
                :>> tooltip = "a0 — any plain value.";
            }
        }
        action wrap : IdentityState {
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = "IdentityState: build the function \\s -> (a0, s). State entering = state leaving; only the value is provided.";
            }
        }
        item sa {
            in value;
            @FpNodePresentation {
                :>> label = "State s a";
                :>> role = "type";
                :>> tooltip = "State s a = (s ⟶ (a, s)). Run this with any state s and you get (a0, s) — the state is preserved exactly.";
            }
        }

        flow from a0.value to wrap.a;
        flow from wrap.sa to sa.value { @FpEdgePresentation { :>> label = "\\s -> (a0, s)"; } }
    }
    view diagram : FpActivityView {
        @FpViewPresentation {
            :>> name = "pure";
        }
        doc /*pure :: a ⟶ State s a   (identity on state, returns a0) — also called: return*/
        expose StatePureProcess;
        render fpActivityDiagram;
    }
}

