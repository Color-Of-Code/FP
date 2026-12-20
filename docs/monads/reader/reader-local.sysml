// SysML v2 — Reader local: implementation activity
// local :: (r ⟶ r) ⟶ Reader r a ⟶ Reader r a
//
// Run an inner reader with a transformed environment.  The transformation
// f is applied to the incoming r, and the inner reader sees only f(r).
// Outside callers still pass the original environment.

package ReaderLocalImpl {
    private import FpDiagram::*;

    action def Local {
        in  f {
            @FpNodePresentation {
                :>> typeLabel = "r ⟶ r";
            }
        }
        in  ma {
            @FpNodePresentation {
                :>> typeLabel = "Reader r a";
            }
        }
        out mb {   // = \r -> runReader ma (f r)
            @FpNodePresentation {
                :>> typeLabel = "Reader r a";
            }
        }
    }

    action def ReaderLocalProcess {
        item f {
            out value;
            @FpNodePresentation {
                :>> label = "r ⟶ r";
                :>> role = "value";
                :>> tooltip = "f : r ⟶ r — environment transformer (e.g. add a key, strip a layer, swap config).";
            }
        }
        item ma {
            out value;
            @FpNodePresentation {
                :>> label = "Reader r a";
                :>> role = "value";
                :>> tooltip = "ma : Reader r a — the inner reader to be run with the transformed environment.";
            }
        }
        action lcl : Local {
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = "Local: build \\r -> runReader ma (f r). The outer caller still supplies the original r; only ma sees f(r).";
            }
        }
        item mb {
            in value;
            @FpNodePresentation {
                :>> label = "Reader r a";
                :>> role = "type";
                :>> tooltip = "Reader r a — same outer signature, but executions of ma are scoped to the transformed environment.";
            }
        }

        flow from f.value to lcl.f;
        flow from ma.value to lcl.ma;
        flow from lcl.mb to mb.value { @FpEdgePresentation { :>> label = "\\r -> runReader ma (f r)"; } }
    }
    view diagram : FpActivityView {
        @FpViewPresentation {
            :>> name = "local";
        }
        doc /*local :: (r ⟶ r) ⟶ Reader r a ⟶ Reader r a   (run inner reader with modified environment) — primitive*/
        expose ReaderLocalProcess;
        render fpActivityDiagram;
    }
}

