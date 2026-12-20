// SysML v2 — Prob pure: implementation activity
// pure :: a ⟶ Dist a   ≡   pure a = [(a, 1.0)]
//
// Build the certain (Dirac) distribution: a occurs with probability 1.
// The total mass is 1, so the distribution is normalised. Using any other
// probability would break the monad laws.

package ProbPureImpl {
    private import FpDiagram::*;

    item def a;

    action def Dirac {
        in  a   : a;
        out da {   // [(a, 1.0)]
            @FpNodePresentation {
                :>> typeLabel = "Dist a";
            }
        }
    }

    action def ProbPureProcess {
        item a0   : a {
            out value : a;
            @FpNodePresentation {
                :>> role = "value";
                :>> tooltip = "a0 — any plain value.";
            }
        }
        action wrap : Dirac {
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = "Dirac: build the singleton distribution [(a0, 1.0)] — all probability mass concentrated on a0.";
            }
        }
        item da {
            in value;
            @FpNodePresentation {
                :>> label = "Dist a";
                :>> role = "type";
                :>> tooltip = "Dist a — a normalised probability distribution. After bind, mass is redistributed by the conditional distributions f a returns.";
            }
        }

        flow from a0.value to wrap.a;
        flow from wrap.da to da.value { @FpEdgePresentation { :>> label = "[(a0, 1.0)]"; } }
    }
    view diagram : FpActivityView {
        @FpViewPresentation {
            :>> name = "pure";
        }
        doc /*pure :: a ⟶ Dist a   (Dirac distribution: a0 with probability 1) — also called: return, certainly*/
        expose ProbPureProcess;
        render fpActivityDiagram;
    }
}

