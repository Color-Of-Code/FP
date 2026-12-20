// SysML v2 — IO motivation: WITHOUT the IO monad (bind)
//
// compute :: Int → Int LOOKS pure.  The type system says: takes an Int,
// returns an Int, no side effects.  The body lies — it reads
// config.txt and writes to the log.  Callers cannot tell from the
// signature, equational reasoning is broken, and order of evaluation
// matters where it shouldn't.

package IOMotivationWithout {
    private import FpDiagram::*;

    item def Int;

    action def Compute {
        in  x : Int;
        out _ : Int {
            @FpNodePresentation {
                :>> label = "";
            }
        }
    }

    action def ComputeWithout {
        // input
        item x : Int {
            out value : Int;
            @FpNodePresentation {
                :>> role = "value";
                :>> tooltip = "x : Int — the only input the caller sees.";
            }
        }

        // single "pure-looking" function
        action compute : Compute {
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = "compute :: Int → Int — the type promises a pure function. The implementation breaks that promise.";
            }
        }

        // output
        item result  : Int {
            in value : Int;
            @FpNodePresentation {
                :>> role = "type";
                :>> tooltip = "result : Int — looks like a pure return, but its computation depended on a file and a log call.";
            }
        }

        // hidden side effects — same compute action, but its body
        // performs IO that the type signature does not advertise
        action hiddenReadConfig {
            @FpNodePresentation {
                :>> typeLabel = "reads config.txt";
                :>> role = "function";
                :>> tooltip = "Hidden effect: reads config.txt during execution. Not visible in the type.";
            }
        }
        action hiddenWriteLog {
            @FpNodePresentation {
                :>> typeLabel = "writes to log";
                :>> role = "function";
                :>> tooltip = "Hidden effect: writes to a log during execution. Not visible in the type.";
            }
        }

        flow from x.value to compute.x;
        flow from compute._ to result.value;
        first compute then hiddenReadConfig { @FpEdgePresentation { :>> label = "hidden"; } }
        first compute then hiddenWriteLog { @FpEdgePresentation { :>> label = "hidden"; } }
    }
    view diagram : FpActivityView {
        @FpViewPresentation {
            :>> name = "compute";
        }
        doc /*Without IO: side effects hidden inside a pure-looking type*/
        expose ComputeWithout;
        render fpActivityDiagram;
    }
}

