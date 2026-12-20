// SysML v2 — State get: implementation activity
// get :: State s s
//
// Read the current state and produce it as the result.  The state itself
// is unchanged.  Equivalent to \s -> (s, s).

package StateGetImpl {
    private import FpDiagram::*;

    action def Get {
        out gs {   // = \s -> (s, s)
            @FpNodePresentation {
                :>> typeLabel = "State s s";
            }
        }
    }

    action def StateGetProcess {
        action get : Get {
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = "Get: build \\s -> (s, s) — value and outgoing state are both the incoming state.";
            }
        }
        item gs {
            in value;
            @FpNodePresentation {
                :>> label = "State s s";
                :>> role = "type";
                :>> tooltip = "State s s — a stateful computation that observes s without modifying it.";
            }
        }

        flow from get.gs to gs.value { @FpEdgePresentation { :>> label = "\\s -> (s, s)"; } }
    }
    view diagram : FpActivityView {
        @FpViewPresentation {
            :>> name = "get";
        }
        doc /*get :: State s s   (return the current state as the result; state unchanged) — primitive*/
        expose StateGetProcess;
        render fpActivityDiagram;
    }
}

