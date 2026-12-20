// SysML v2 — State bind: implementation activity
// Key insight: s1 (the TRANSFORMED state from step 1) flows into step 2 — NOT s0.
// Each step threads the state forward. Contrast with Reader where the SAME env is reused.

package StateBindImpl {
    private import FpDiagram::*;

    item def a;
    item def b;
    item def s;

    action def RunSA {
        in  sa {  // s ⟶ (a, s)
            @FpNodePresentation {
                :>> typeLabel = "State s a";
            }
        }
        in  s0  : s;            // current state going IN
        out a   : a;            // value result
        out s1  : s;            // state AFTER running sa (≠ s0 in general)
    }

    action def ApplyF {
        in  a   : a;
        in  f {
            @FpNodePresentation {
                :>> typeLabel = "a ⟶ State s b";
            }
        }
        out sb {  // s ⟶ (b, s)
            @FpNodePresentation {
                :>> typeLabel = "State s b";
            }
        }
    }

    action def RunSB {
        in  sb {  // s ⟶ (b, s)
            @FpNodePresentation {
                :>> typeLabel = "State s b";
            }
        }
        in  s1  : s;            // s1 from step 1 — NOT s0
        out b   : b;            // value result
        out s2  : s;            // state AFTER running f(a)
    }

    action def StateBindProcess {
        item sa {
            out value;
            @FpNodePresentation {
                :>> label = "State s a";
                :>> role = "type";
                :>> tooltip = "State s a — a computation: given state s returns (a, s')";
            }
        }
        item f {
            out value;
            @FpNodePresentation {
                :>> label = "a ⟶ State s b";
                :>> role = "hof";
                :>> tooltip = "(a ⟶ State s b) — the continuation; given result a, builds the next state computation";
            }
        }
        item s0     : s {               // initial state
            out value : s;
            @FpNodePresentation {
                :>> role = "value";
                :>> tooltip = "s — the initial state entering the bind. Flows into run_sa.";
            }
        }
        action run_sa  : RunSA {
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = "Run sa(s0): execute the first computation. Produces BOTH result a AND new state s1.";
            }
        }
        item s1      : s {              // state after step 1 — NOT s0
            inout value : s;
            @FpNodePresentation {
                :>> role = "value";
                :>> tooltip = "s — the state AFTER running sa. This is s1 ≠ s0. It is s1 (not s0) that flows to run_sb. Critical difference from Reader.";
            }
        }
        action apply_f : ApplyF {
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = "Apply f(a): build the next computation State s b — a function not yet run, applied to s1 by run_sb.";
            }
        }
        action run_sb  : RunSB {
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = "Run f(a)(s1): execute the second computation with the UPDATED state s1. s0 is not used here.";
            }
        }
        item b       : b {
            in value : b;
            @FpNodePresentation {
                :>> role = "value";
                :>> tooltip = "b — the final value result";
            }
        }
        item s2      : s {              // final state after step 2
            in value : s;
            @FpNodePresentation {
                :>> role = "value";
                :>> tooltip = "s — the final state after both steps. s0 ≠ s1 ≠ s2 in general; each step transforms the state.";
            }
        }

        flow from sa.value to run_sa.sa;
        flow from s0.value to run_sa.s0;       // initial state enters
        flow from run_sa.a to apply_f.a { @FpEdgePresentation { :>> label = "a"; } }
        flow from run_sa.s1 to s1.value;          // transformed state exits step 1
        flow from f.value to apply_f.f;
        flow from apply_f.sb to run_sb.sb { @FpEdgePresentation { :>> label = "State s b"; } }
        flow from s1.value to run_sb.s1;       // s1 (NOT s0) flows into step 2
        flow from run_sb.b to b.value;
        flow from run_sb.s2 to s2.value;          // further transformed state

        first run_sa then apply_f;
        first apply_f then run_sb;
    }
    view diagram : FpActivityView {
        @FpViewPresentation {
            :>> name = "bind";
        }
        doc /*State bind: s0 → run sa → (a, s1) → run f(a)(s1) → (b, s2) — also called: flatMap, >>=*/
        expose StateBindProcess;
        render fpActivityDiagram;
    }
}

