// SysML v2 — State motivation: WITHOUT the State monad (bind)
//
// State is threaded as explicit variables s0, s1, s2, s3.  Every step
// must accept the previous state and return the next.  Passing s1
// where s2 was intended compiles cleanly but is a silent bug.
//
// We use "(X, s)" pairs here — the same shape as State s X in the
// with-monad diagram (State s a IS s → (a, s) under the hood).  What
// differs is HOW the state is threaded: explicit s0/s1/s2/s3
// plumbing vs. automatic via bind.

package StateMotivationWithout {
    private import FpDiagram::*;

    item def A;
    item def B;
    item def C;

    action def Step1 {
        in  a    : A;
        in  sIn {
            @FpNodePresentation {
                :>> typeLabel = "s";
            }
        }
        out _ {
            @FpNodePresentation {
                :>> typeLabel = "(B, s)";
                :>> label = "";
            }
        }
    }

    action def Step2 {
        in  b    : B;
        in  sIn {
            @FpNodePresentation {
                :>> typeLabel = "s";
            }
        }
        out _ {
            @FpNodePresentation {
                :>> typeLabel = "(C, s)";
                :>> label = "";
            }
        }
    }

    action def Step3 {
        in  c    : C;
        in  sIn {
            @FpNodePresentation {
                :>> typeLabel = "s";
            }
        }
        out _ {
            @FpNodePresentation {
                :>> typeLabel = "(D, s)";
                :>> label = "";
            }
        }
    }

    action def StateChainWithout {
        // input
        item a0 : A {
            out value : A;
            @FpNodePresentation {
                :>> role = "value";
                :>> tooltip = "Plain input value of type A.";
            }
        }
        item s0 {
            out value;
            @FpNodePresentation {
                :>> label = "s0 (initial)";
                :>> role = "type";
                :>> tooltip = "Initial state, passed in by the caller.";
            }
        }

        // intermediate states must be threaded by hand
        item s1 {
            inout value;
            @FpNodePresentation {
                :>> label = "s1";
                :>> role = "type";
                :>> tooltip = "Intermediate state — must be threaded into step2 by hand.";
            }
        }
        item s2 {
            inout value;
            @FpNodePresentation {
                :>> label = "s2";
                :>> role = "type";
                :>> tooltip = "Intermediate state — passing s1 here instead of s2 compiles fine but is a silent bug.";
            }
        }
        item sFinal {
            in value;
            @FpNodePresentation {
                :>> label = "s3 (final)";
                :>> role = "type";
                :>> tooltip = "Final state — caller is also responsible for receiving and forwarding it.";
            }
        }

        action step1 : Step1 {
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = "step1(a, s0) → (b, s1). Returns a new state alongside the value.";
            }
        }
        action step2 : Step2 {
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = "step2(b, s1) → (c, s2). Must be called with the freshest state — easy to get wrong.";
            }
        }
        action step3 : Step3 {
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = "step3(c, s2) → (d, s3). Same plumbing, repeated.";
            }
        }

        // output
        item outResult {
            in value;
            @FpNodePresentation {
                :>> label = "(D, sFinal)";
                :>> role = "type";
                :>> tooltip = "(d, sFinal) — caller unpacks both.";
            }
        }

        flow from a0.value to step1.a;
        flow from s0.value to step1.sIn;
        flow from step1._ to s1.value { @FpEdgePresentation { :>> label = "(b, s1)"; } }
        flow from s1.value to step2.b;
        flow from step2._ to s2.value { @FpEdgePresentation { :>> label = "(c, s2)"; } }
        flow from s2.value to step3.c;
        flow from step3._ to sFinal.value { @FpEdgePresentation { :>> label = "(d, sFinal)"; } }
        flow from step3._ to outResult.value;
    }
    view diagram : FpActivityView {
        @FpViewPresentation {
            :>> name = "stateChain";
        }
        doc /*Without bind: state threaded as explicit s0/s1/s2/s3 variables*/
        expose StateChainWithout;
        render fpActivityDiagram;
    }
}

