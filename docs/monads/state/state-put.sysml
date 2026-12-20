// SysML v2 — State put: implementation activity
// put :: s ⟶ State s ()
//
// Replace the current state with s' and produce unit.  The new state is
// independent of whatever state was incoming.

package StatePutImpl {
    private import FpDiagram::*;

    item def s;

    action def Put {
        in  sNew : s;
        out su {   // = \_ -> ((), sNew)
            @FpNodePresentation {
                :>> typeLabel = "State s ()";
            }
        }
    }

    action def StatePutProcess {
        item sNew : s {
            out value : s;
            @FpNodePresentation {
                :>> role = "value";
                :>> tooltip = "sNew — the new state value to install (replaces whatever state was current).";
            }
        }
        action put  : Put {
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = "Put: build \\_ -> ((), sNew) — discards incoming state, emits sNew as outgoing state.";
            }
        }
        item su {
            in value;
            @FpNodePresentation {
                :>> label = "State s ()";
                :>> role = "type";
                :>> tooltip = "State s () — value is unit, state is now sNew. Subsequent steps see sNew.";
            }
        }

        flow from sNew.value to put.sNew;
        flow from put.su to su.value { @FpEdgePresentation { :>> label = "\\_ -> ((), sNew)"; } }
    }
    view diagram : FpActivityView {
        @FpViewPresentation {
            :>> name = "put";
        }
        doc /*put :: s ⟶ State s ()   (overwrite the state with s'; result is unit) — primitive*/
        expose StatePutProcess;
        render fpActivityDiagram;
    }
}

