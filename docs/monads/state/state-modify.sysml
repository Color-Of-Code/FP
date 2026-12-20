// SysML v2 — State modify: implementation activity
// modify :: (s ⟶ s) ⟶ State s ()
//
// Apply f to the current state, install the result as the new state, and
// produce unit.  Defined as: modify f = get >>= put . f.

package StateModifyImpl {
    private import FpDiagram::*;

    action def Modify {
        in  f {
            @FpNodePresentation {
                :>> typeLabel = "s ⟶ s";
            }
        }
        out su {   // = \s -> ((), f s)
            @FpNodePresentation {
                :>> typeLabel = "State s ()";
            }
        }
    }

    action def StateModifyProcess {
        item f {
            out value;
            @FpNodePresentation {
                :>> label = "s ⟶ s";
                :>> role = "value";
                :>> tooltip = "f : s ⟶ s — pure state-update function (e.g. (+1), Map.insert k v, addLog).";
            }
        }
        action mdf : Modify {
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = "Modify: build \\s -> ((), f s). Equivalent to: do { s <- get; put (f s) }.";
            }
        }
        item su {
            in value;
            @FpNodePresentation {
                :>> label = "State s ()";
                :>> role = "type";
                :>> tooltip = "State s () — unit value, new state is f(prev). Reads and writes happen in a single step.";
            }
        }

        flow from f.value to mdf.f;
        flow from mdf.su to su.value { @FpEdgePresentation { :>> label = "\\s -> ((), f s)"; } }
    }
    view diagram : FpActivityView {
        @FpViewPresentation {
            :>> name = "modify";
        }
        doc /*modify :: (s ⟶ s) ⟶ State s ()   (transform the state in place; result is unit) — primitive*/
        expose StateModifyProcess;
        render fpActivityDiagram;
    }
}

