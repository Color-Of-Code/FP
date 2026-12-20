// SysML v2 — IO bind: implementation activity
// IO a is a DESCRIPTION (recipe) of a side-effectful computation — nothing runs until exec.
// bind sequences two recipes: execute first, feed its result to the second recipe, execute that.
// The order of bind calls determines the order of real-world side effects.

package IOBindImpl {
    private import FpDiagram::*;

    item def a;
    item def b;

    action def ExecA {
        in  ia {  // a description of an effect
            @FpNodePresentation {
                :>> typeLabel = "IO a";
            }
        }
        out a   : a;       // the value produced when the effect actually runs
    }

    action def BuildNext {
        in  a   : a;
        in  f {
            @FpNodePresentation {
                :>> typeLabel = "a ⟶ IO b";
            }
        }
        out ib {  // the next effect description, built from a
            @FpNodePresentation {
                :>> typeLabel = "IO b";
            }
        }
    }

    action def ExecB {
        in  ib {
            @FpNodePresentation {
                :>> typeLabel = "IO b";
            }
        }
        out b   : b;
    }

    action def IOBindProcess {
        item ia {
            out value;
            @FpNodePresentation {
                :>> label = "IO a";
                :>> role = "type";
                :>> tooltip = "IO a — a description (recipe) of a side-effectful computation. Nothing has run yet.";
            }
        }
        item f {
            out value;
            @FpNodePresentation {
                :>> label = "a ⟶ IO b";
                :>> role = "hof";
                :>> tooltip = "(a ⟶ IO b) — given result a, constructs the next IO action description";
            }
        }
        action exec_a  : ExecA {
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = "Execute ia: the runtime runs the described effect and produces value a. Real I/O happens here.";
            }
        }
        action build   : BuildNext {
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = "Apply f(a): build the next IO action description from a. No effect yet — only the description is created.";
            }
        }
        action exec_b  : ExecB {
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = "Execute IO b: the runtime runs the second described effect. Effects of ia happened BEFORE this.";
            }
        }
        item b       : b {
            in value : b;
            @FpNodePresentation {
                :>> role = "value";
                :>> tooltip = "b — the final result. The sequencing of exec_a before exec_b is the entire bind contract.";
            }
        }

        flow from ia.value to exec_a.ia;
        flow from exec_a.a to build.a { @FpEdgePresentation { :>> label = "a"; } }
        flow from f.value to build.f;
        flow from build.ib to exec_b.ib { @FpEdgePresentation { :>> label = "IO b"; } }
        flow from exec_b.b to b.value;

        first exec_a then build;
        first build then exec_b;
    }
    view diagram : FpActivityView {
        @FpViewPresentation {
            :>> name = "bind";
        }
        doc /*IO bind: execute ia, feed a to f to build IO b, execute IO b — also called: .then (Promises), >>=*/
        expose IOBindProcess;
        render fpActivityDiagram;
    }
}

