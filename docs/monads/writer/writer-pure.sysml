// SysML v2 — Writer pure: implementation activity
// pure :: a ⟶ (a, mempty)
//
// Pair a with the monoid identity element of the log type w.
// "mempty" is the empty log — "" for String, [] for List, 0 for Sum, mempty
// for any Monoid w. Using anything else (e.g. a sentinel log line) would
// break the left-identity law.

package WriterPureImpl {
    private import FpDiagram::*;

    item def a;

    action def PairWithMempty {
        in  a   : a;
        out wa {
            @FpNodePresentation {
                :>> typeLabel = "(a, mempty)";
            }
        }
    }

    action def WriterPureProcess {
        item a0  : a {
            out value : a;
            @FpNodePresentation {
                :>> role = "value";
                :>> tooltip = "a0 — any plain value.";
            }
        }
        action wrap : PairWithMempty {
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = "PairWithMempty: pair a0 with the monoid identity of w (\"\", [], 0, mempty, …). The empty log accumulates correctly when combined with any other log.";
            }
        }
        item wa {
            in value;
            @FpNodePresentation {
                :>> label = "(a, mempty)";
                :>> role = "type";
                :>> tooltip = "(a0, mempty) : (a, w) — value preserved, log empty. Subsequent bind appends each step's log fragment via <>.";
            }
        }

        flow from a0.value to wrap.a;
        flow from wrap.wa to wa.value;
    }
    view diagram : FpActivityView {
        @FpViewPresentation {
            :>> name = "pure";
        }
        doc /*pure :: a ⟶ (a, mempty)   (pair with the monoid identity of the log) — also called: return*/
        expose WriterPureProcess;
        render fpActivityDiagram;
    }
}

