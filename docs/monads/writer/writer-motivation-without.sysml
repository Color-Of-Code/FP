// SysML v2 — Writer motivation: WITHOUT the Writer monad (bind)
//
// The log is threaded by hand alongside every value.  Each step takes
// the previous (value, log) pair, appends to it, and returns a new
// pair.  Concatenation is manual; passing log1 where log2 was expected
// silently drops every entry written since.
//
// We use "(R, Log)" pairs here — the same shape as Writer w R in the
// with-monad diagram (Writer w a IS (a, w) under the hood).  What
// differs is HOW the log is concatenated: manual append at every step
// vs. automatic via the Monoid + bind.

package WriterMotivationWithout {
    private import FpDiagram::*;

    item def A;
    item def R1;
    item def R2;

    action def Step1 {
        in  x    : A;
        in  log0 {
            @FpNodePresentation {
                :>> typeLabel = "Log";
            }
        }
        out _ {
            @FpNodePresentation {
                :>> typeLabel = "(R1, Log)";
                :>> label = "";
            }
        }
    }

    action def Step2 {
        in  r1   : R1;
        in  log1 {
            @FpNodePresentation {
                :>> typeLabel = "Log";
            }
        }
        out _ {
            @FpNodePresentation {
                :>> typeLabel = "(R2, Log)";
                :>> label = "";
            }
        }
    }

    action def Step3 {
        in  r2   : R2;
        in  log2 {
            @FpNodePresentation {
                :>> typeLabel = "Log";
            }
        }
        out _ {
            @FpNodePresentation {
                :>> typeLabel = "(R3, Log)";
                :>> label = "";
            }
        }
    }

    action def WriterChainWithout {
        // input
        item x         : A {
            out value : A;
            @FpNodePresentation {
                :>> role = "value";
                :>> tooltip = "Plain input value of type A.";
            }
        }
        item emptyLog {
            out value;
            @FpNodePresentation {
                :>> label = "Log = []";
                :>> role = "type";
                :>> tooltip = "Initial empty log — caller must pass it in.";
            }
        }

        // three steps, each receives AND returns the running log
        action step1     : Step1 {
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = "step1(x, log0) → (r1, log0 ++ entries1). Must accept and return the running log.";
            }
        }
        action step2     : Step2 {
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = "step2(r1, log1) → (r2, log1 ++ entries2). Passing log0 instead of log1 silently drops entries.";
            }
        }
        action step3     : Step3 {
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = "step3(r2, log2) → (r3, log2 ++ entries3). Same plumbing repeated. Adding a step means adding two more parameters everywhere it is called from.";
            }
        }

        // output
        item outResult {
            in value;
            @FpNodePresentation {
                :>> label = "(R3, log123)";
                :>> role = "type";
                :>> tooltip = "(r3, log123) — caller unpacks both.";
            }
        }

        flow from x.value to step1.x;
        flow from emptyLog.value to step1.log0;
        flow from step1._ to step2.r1 { @FpEdgePresentation { :>> label = "(r1, log1)"; } }
        flow from step2._ to step3.r2 { @FpEdgePresentation { :>> label = "(r2, log2)"; } }
        flow from step3._ to outResult.value { @FpEdgePresentation { :>> label = "(r3, log123)"; } }
    }
    view diagram : FpActivityView {
        @FpViewPresentation {
            :>> name = "writerChain";
        }
        doc /*Without bind: log threaded as an explicit second parameter at every step*/
        expose WriterChainWithout;
        render fpActivityDiagram;
    }
}

