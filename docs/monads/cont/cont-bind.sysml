// SysML v2 — Cont bind: implementation activity
// bind m f = \k -> m (\a -> f a k)
//
// The "current step runs last" inversion:
//   1. Build a new inner continuation k2 = \a -> f(a)(k)  (captures f and k in a closure)
//   2. Give k2 to m — m runs with k2 as its downstream continuation
//
// m is NOT run first — it is given a prepared continuation and will call it when ready.
// callCC exploits this to capture k as an escape function.

package ContBindImpl {
    private import FpDiagram::*;

    item def r;

    action def BuildInnerK {
        in  f {
            @FpNodePresentation {
                :>> typeLabel = "a ⟶ Cont r b";
            }
        }
        in  k {          // downstream continuation (what happens after b)
            @FpNodePresentation {
                :>> typeLabel = "b ⟶ r";
            }
        }
        out k2 {          // inner continuation: \a -> f(a)(k)
            @FpNodePresentation {
                :>> typeLabel = "a ⟶ r";
            }
        }
    }

    action def RunM {
        in  m {        // = (a ⟶ r) ⟶ r — waiting for its continuation
            @FpNodePresentation {
                :>> typeLabel = "Cont r a";
            }
        }
        in  k2 {          // the inner continuation we built
            @FpNodePresentation {
                :>> typeLabel = "a ⟶ r";
            }
        }
        out r   : r;                 // the final result
    }

    action def ContBindProcess {
        item m {
            out value;
            @FpNodePresentation {
                :>> label = "Cont r a";
                :>> role = "type";
                :>> tooltip = "Cont r a = (a ⟶ r) ⟶ r — m is waiting for its continuation. It does not run yet.";
            }
        }
        item f {
            out value;
            @FpNodePresentation {
                :>> label = "a ⟶ Cont r b";
                :>> role = "hof";
                :>> tooltip = "(a ⟶ Cont r b) — the continuation step; given a, produces a Cont r b action";
            }
        }
        item k {         // the downstream continuation (final consumer)
            out value;
            @FpNodePresentation {
                :>> label = "b ⟶ r";
                :>> role = "value";
                :>> tooltip = "(b ⟶ r) — the downstream continuation: what happens after b is produced";
            }
        }
        action compose : BuildInnerK {  // build \a -> f(a)(k)
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = "Build inner continuation k2 = \\a -> f(a)(k)\nThis closure captures both f and k.\nWhen called with a, it: runs f(a) to get Cont r b, then runs that with k.";
            }
        }
        item k2 {         // composed inner continuation
            inout value;
            @FpNodePresentation {
                :>> label = "a ⟶ r";
                :>> role = "value";
                :>> tooltip = "(a ⟶ r) — the composed continuation. When m eventually produces a, it calls k2(a), which runs f(a) and then k.";
            }
        }
        action run : RunM {             // give k2 to m; m runs LAST
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = "Run m with k2: m(k2). m runs LAST — this is the inversion of control.\nIf callCC is used, k (the downstream continuation) can be captured as an escape function.";
            }
        }
        item r   : r {
            in value : r;
            @FpNodePresentation {
                :>> role = "type";
                :>> tooltip = "r — the final result of the entire composed computation";
            }
        }

        flow from f.value to compose.f;
        flow from k.value to compose.k;        // k is captured in the closure
        flow from compose.k2 to k2.value;
        flow from m.value to run.m;
        flow from k2.value to run.k2;           // m is given the composed continuation
        flow from run.r to r.value;

        first compose then run;
    }
    view diagram : FpActivityView {
        @FpViewPresentation {
            :>> name = "bind";
        }
        doc /*Cont bind: build inner continuation k2 = (a → f(a)(k)), give k2 to m — also called: >>=*/
        expose ContBindProcess;
        render fpActivityDiagram;
    }
}

