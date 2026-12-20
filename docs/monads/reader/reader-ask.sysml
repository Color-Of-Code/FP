// SysML v2 — Reader ask: implementation activity
// ask :: Reader r r
//
// Retrieve the entire environment as the result.  ask is the function
// \r -> r — when run with environment r, it returns r itself.

package ReaderAskImpl {
    private import FpDiagram::*;

    action def Ask {
        out ra {   // = \r -> r
            @FpNodePresentation {
                :>> typeLabel = "Reader r r";
            }
        }
    }

    action def ReaderAskProcess {
        action ask : Ask {
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = "Ask: build the function \\r -> r — when run, returns the environment unchanged.";
            }
        }
        item ra {
            in value;
            @FpNodePresentation {
                :>> label = "Reader r r";
                :>> role = "type";
                :>> tooltip = "Reader r r — a reader whose result is the environment itself.  Use 'asks f' for a projected field.";
            }
        }

        flow from ask.ra to ra.value { @FpEdgePresentation { :>> label = "\\r -> r"; } }
    }
    view diagram : FpActivityView {
        @FpViewPresentation {
            :>> name = "ask";
        }
        doc /*ask :: Reader r r   (return the environment as the result) — primitive*/
        expose ReaderAskProcess;
        render fpActivityDiagram;
    }
}

