// SysML v2 — Cont motivation: WITHOUT callCC / Cont monad
//
// Early-exit is faked with a sentinel value (ABORT).  Every layer
// must inspect the previous step's return value, recognise the
// sentinel, and re-emit it.  One missed check and the sentinel
// becomes data.

package ContMotivationWithout {
    private import FpDiagram::*;

    item def A;
    item def B;
    item def C;

    action def Step1 {
        in  a : A;
        out _ {
            @FpNodePresentation {
                :>> typeLabel = "B | ABORT";
                :>> label = "";
            }
        }
    }

    action def Step2 {
        in  b : B;
        out _ {
            @FpNodePresentation {
                :>> typeLabel = "C | ABORT";
                :>> label = "";
            }
        }
    }

    action def Step3 {
        in  c : C;
        out _ {
            @FpNodePresentation {
                :>> typeLabel = "D | ABORT";
                :>> label = "";
            }
        }
    }

    action def ContChainWithout {
        // input
        item x : A {
            out value : A;
            @FpNodePresentation {
                :>> role = "value";
                :>> tooltip = "x : A — the input to the chain.";
            }
        }

        // three fallible steps
        action step1 : Step1 {
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = "step1 — may return ABORT. Caller must check.";
            }
        }
        action step2 : Step2 {
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = "step2 — same protocol. Skipping the check feeds ABORT into a function expecting B.";
            }
        }
        action step3 : Step3 {
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = "step3 — yet another check. The same boilerplate, three times.";
            }
        }

        // one ABORT guard per step
        decide check1 {
            in value;
            out abortValue;
            out continueValue;
            out didAbort : ScalarValues::Boolean;
            @FpNodePresentation {
                :>> label = "ABORT?";
                :>> tooltip = "Sentinel guard #1 — pattern-matches on ABORT. The non-ABORT branch carries b to step2; ABORT joins abortRail.";
            }
        }
        decide check2 {
            in value;
            out abortValue;
            out continueValue;
            out didAbort : ScalarValues::Boolean;
            @FpNodePresentation {
                :>> label = "ABORT?";
                :>> tooltip = "Sentinel guard #2 — same shape, different step.";
            }
        }
        decide check3 {
            in value;
            out abortValue;
            out continueValue;
            out didAbort : ScalarValues::Boolean;
            @FpNodePresentation {
                :>> label = "ABORT?";
                :>> tooltip = "Sentinel guard #3 — yet another by-hand check.";
            }
        }

        // all ABORT branches converge here
        merge abortRail { inout value; }

        // outputs
        item aborted {
            in value;
            @FpNodePresentation {
                :>> label = "ABORT";
                :>> role = "type";
                :>> tooltip = "ABORT — produced by any step that wished to short-circuit and re-emitted by every subsequent caller.";
            }
        }
        item final {
            in value;
            @FpNodePresentation {
                :>> label = "D";
                :>> role = "value";
                :>> tooltip = "D — the happy-path output; reached only when no step aborted.";
            }
        }

        // happy path
        flow from x.value to step1.a;
        flow from step1._ to check1.value { @FpEdgePresentation { :>> label = "B | ABORT"; } }
        flow check1ToAbortRail from check1.abortValue to abortRail.value { @FpEdgePresentation { :>> label = "ABORT"; } }
        first check1 if check1.didAbort then check1ToAbortRail;
        flow check1ToStep2 from check1.continueValue to step2.b { @FpEdgePresentation { :>> label = "b : B"; } }
        first check1 if not check1.didAbort then check1ToStep2;

        flow from step2._ to check2.value { @FpEdgePresentation { :>> label = "C | ABORT"; } }
        flow check2ToAbortRail from check2.abortValue to abortRail.value { @FpEdgePresentation { :>> label = "ABORT"; } }
        first check2 if check2.didAbort then check2ToAbortRail;
        flow check2ToStep3 from check2.continueValue to step3.c { @FpEdgePresentation { :>> label = "c : C"; } }
        first check2 if not check2.didAbort then check2ToStep3;

        flow from step3._ to check3.value { @FpEdgePresentation { :>> label = "D | ABORT"; } }
        flow check3ToAbortRail from check3.abortValue to abortRail.value { @FpEdgePresentation { :>> label = "ABORT"; } }
        first check3 if check3.didAbort then check3ToAbortRail;
        flow check3ToFinal from check3.continueValue to final.value { @FpEdgePresentation { :>> label = "d : D"; } }
        first check3 if not check3.didAbort then check3ToFinal;

        flow from abortRail.value to aborted.value;
    }
    view diagram : FpActivityView {
        @FpViewPresentation {
            :>> name = "contChain";
        }
        doc /*Without callCC: every caller must propagate the ABORT sentinel*/
        expose ContChainWithout;
        render fpActivityDiagram;
    }
}

