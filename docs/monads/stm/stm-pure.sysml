// SysML v2 — STM pure: implementation activity
// pure :: a ⟶ STM a
//
// Build an STM transaction that performs no read or write — it just
// produces a. When committed, this is a no-op for the transactional log.
// Useful as the trivial leaf of a larger STM computation.

package STMPureImpl {
    private import FpDiagram::*;

    item def a;

    action def WrapAsSTM {
        in  a  : a;
        out sa {   // empty transaction yielding a
            @FpNodePresentation {
                :>> typeLabel = "STM a";
            }
        }
    }

    action def STMPureProcess {
        item a0   : a {
            out value : a;
            @FpNodePresentation {
                :>> role = "value";
                :>> tooltip = "a0 — any plain value.";
            }
        }
        action wrap : WrapAsSTM {
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = "WrapAsSTM: build a transaction that touches no TVar. Empty read set, empty write set — always commits.";
            }
        }
        item sa {
            in value;
            @FpNodePresentation {
                :>> label = "STM a";
                :>> role = "type";
                :>> tooltip = "STM a — a transaction whose only effect is producing a0. Combines with other STM actions via bind / orElse without conflict.";
            }
        }

        flow from a0.value to wrap.a;
        flow from wrap.sa to sa.value { @FpEdgePresentation { :>> label = "STM (return a0)"; } }
    }
    view diagram : FpActivityView {
        @FpViewPresentation {
            :>> name = "pure";
        }
        doc /*pure :: a ⟶ STM a   (no-read, no-write transaction yielding a0) — also called: return*/
        expose STMPureProcess;
        render fpActivityDiagram;
    }
}

