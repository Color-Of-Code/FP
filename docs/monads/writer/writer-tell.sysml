// SysML v2 — Writer tell: implementation activity
// tell :: w ⟶ Writer w ()
//
// Append a log fragment w0 to the writer's accumulated log without
// producing any meaningful value (the result is unit).  This is the core
// "logging" primitive of the Writer monad.

package WriterTellImpl {
    private import FpDiagram::*;

    item def w;

    action def Tell {
        in  w0  : w;
        out wu {   // = ((), w0)
            @FpNodePresentation {
                :>> typeLabel = "Writer w ()";
            }
        }
    }

    action def WriterTellProcess {
        item w0 : w {
            out value : w;
            @FpNodePresentation {
                :>> role = "value";
                :>> tooltip = "w0 — a log fragment of monoid type w (e.g. \"step done\\n\", [event], 1).";
            }
        }
        action tell : Tell {
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = "Tell: emit w0 into the Writer log. The value component is unit ().";
            }
        }
        item wu {
            in value;
            @FpNodePresentation {
                :>> label = "Writer w ()";
                :>> role = "type";
                :>> tooltip = "Writer w () = ((), w0). Subsequent bind concatenates this fragment with later logs via the monoid <>.";
            }
        }

        flow from w0.value to tell.w0;
        flow from tell.wu to wu.value { @FpEdgePresentation { :>> label = "((), w0)"; } }
    }
    view diagram : FpActivityView {
        @FpViewPresentation {
            :>> name = "tell";
        }
        doc /*tell :: w ⟶ Writer w ()   (append w0 to the log; result is unit) — primitive*/
        expose WriterTellProcess;
        render fpActivityDiagram;
    }
}

