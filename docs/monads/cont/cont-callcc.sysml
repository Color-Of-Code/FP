// SysML v2 — Cont callCC: implementation activity
// callCC :: ((a ⟶ Cont r b) ⟶ Cont r a) ⟶ Cont r a
//
// "call with current continuation" — capture the surrounding
// continuation k and hand it to the user's function f as an escape
// procedure.  Calling that escape with a value short-circuits to the
// outer continuation, skipping any pending work.

package ContCallCCImpl {
    private import FpDiagram::*;

    action def CallCC {
        in  f {
            @FpNodePresentation {
                :>> typeLabel = "(a ⟶ Cont r b) ⟶ Cont r a";
            }
        }
        out ca {
            @FpNodePresentation {
                :>> typeLabel = "Cont r a";
            }
        }
    }

    action def ContCallCCProcess {
        item f {
            out value;
            @FpNodePresentation {
                :>> label = "(a ⟶ Cont r b) ⟶ Cont r a";
                :>> role = "value";
                :>> tooltip = "f — user-supplied function that receives the captured escape (a ⟶ Cont r b) and returns the body's continuation.";
            }
        }
        action cc : CallCC {
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = "CallCC: pack the outer k so that calling escape(a) bypasses any code following callCC and resumes the outer continuation with a.";
            }
        }
        item ca {
            in value;
            @FpNodePresentation {
                :>> label = "Cont r a";
                :>> role = "type";
                :>> tooltip = "Cont r a — same outer type as f's result; control flow may exit early via the escape.";
            }
        }

        flow from f.value to cc.f;
        flow from cc.ca to ca.value { @FpEdgePresentation { :>> label = "\\k -> runCont (f (\\a -> \\_ -> k a)) k"; } }
    }
    view diagram : FpActivityView {
        @FpViewPresentation {
            :>> name = "callCC";
        }
        doc /*callCC :: ((a ⟶ Cont r b) ⟶ Cont r a) ⟶ Cont r a   (capture the current continuation as an escape) — primitive*/
        expose ContCallCCProcess;
        render fpActivityDiagram;
    }
}

