// SysML v2 — IO pure: implementation activity
// pure :: a ⟶ IO a   (Haskell calls this 'return')
//
// Build an IO description that, when executed by the runtime, yields a
// without performing any side effect. pure is the trivial recipe — no
// console, no file system, no network — just "produce this value".

package IOPureImpl {
    private import FpDiagram::*;

    item def a;

    action def WrapAsIO {
        in  a  : a;
        out ia {   // a no-op recipe that yields a
            @FpNodePresentation {
                :>> typeLabel = "IO a";
            }
        }
    }

    action def IOPureProcess {
        item a0  : a {
            out value : a;
            @FpNodePresentation {
                :>> role = "value";
                :>> tooltip = "a0 — any plain value.";
            }
        }
        action wrap : WrapAsIO {
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = "WrapAsIO: build a no-op IO description that, when executed, returns a0. No real I/O happens at construction OR execution.";
            }
        }
        item ia {
            in value;
            @FpNodePresentation {
                :>> label = "IO a";
                :>> role = "type";
                :>> tooltip = "IO a — a description carrying a0. Sequencing with bind preserves a0 unchanged (left identity).";
            }
        }

        flow from a0.value to wrap.a;
        flow from wrap.ia to ia.value { @FpEdgePresentation { :>> label = "IO (return a0)"; } }
    }
    view diagram : FpActivityView {
        @FpViewPresentation {
            :>> name = "pure";
        }
        doc /*pure :: a ⟶ IO a   (effect-free description that yields a0) — also called: return, IO.pure*/
        expose IOPureProcess;
        render fpActivityDiagram;
    }
}

