// SysML v2 — STM orElse: implementation activity
// orElse :: STM a ⟶ STM a ⟶ STM a
//
// Try the first transaction; if it calls retry, discard its effects and
// run the second transaction instead.  Provides composable choice without
// resorting to exceptions.

package STMOrElseImpl {
    private import FpDiagram::*;

    action def OrElse {
        in  s1 {
            @FpNodePresentation {
                :>> typeLabel = "STM a";
            }
        }
        in  s2 {
            @FpNodePresentation {
                :>> typeLabel = "STM a";
            }
        }
        out sr {
            @FpNodePresentation {
                :>> typeLabel = "STM a";
            }
        }
    }

    action def STMOrElseProcess {
        item s1 {
            out value;
            @FpNodePresentation {
                :>> label = "STM a";
                :>> role = "value";
                :>> tooltip = "s1 : STM a — primary transaction.  If it commits, sr is its result.";
            }
        }
        item s2 {
            out value;
            @FpNodePresentation {
                :>> label = "STM a";
                :>> role = "value";
                :>> tooltip = "s2 : STM a — alternative transaction tried only if s1 calls retry.";
            }
        }
        action oe : OrElse {
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = "OrElse: a left-biased choice. Reads from s1 are still tracked even when s2 runs, so the combined transaction blocks if both retry.";
            }
        }
        item sr {
            in value;
            @FpNodePresentation {
                :>> label = "STM a";
                :>> role = "type";
                :>> tooltip = "STM a — result of whichever branch commits.  Never blocks unless both branches retry.";
            }
        }

        flow from s1.value to oe.s1;
        flow from s2.value to oe.s2;
        flow from oe.sr to sr.value { @FpEdgePresentation { :>> label = "run s1; on retry, run s2"; } }
    }
    view diagram : FpActivityView {
        @FpViewPresentation {
            :>> name = "orElse";
        }
        doc /*orElse :: STM a ⟶ STM a ⟶ STM a   (try s1; on retry, fall back to s2) — primitive*/
        expose STMOrElseProcess;
        render fpActivityDiagram;
    }
}

