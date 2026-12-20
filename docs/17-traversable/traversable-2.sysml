// SysML v2 — traversable: sequence :: T(Fa) ⟶ F(Ta)

package TraversableSequence {
    private import FpDiagram::*;

    action def SequenceOp {
        in  tfa {  // container of effects
            @FpNodePresentation {
                :>> typeLabel = "T(Fa)";
            }
        }
        out fta {  // single effect wrapping container
            @FpNodePresentation {
                :>> typeLabel = "F(Ta)";
            }
        }
    }

    action def SequenceProcess {
        item Tfa {  // container of effects
            out value;
            @FpNodePresentation {
                :>> label = "T(Fa)";
                :>> role = "type";
                :>> tooltip = "T(Fa) — a container of effects (e.g. [Maybe a, Maybe a, ...])";
            }
        }
        action seq : SequenceOp {
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = "sequence: swaps T and F — collects all effects into one outer F";
            }
        }
        item Fta {  // single effect wrapping container
            in value;
            @FpNodePresentation {
                :>> label = "F(Ta)";
                :>> role = "type";
                :>> tooltip = "F(Ta) — one effect wrapping the whole container (e.g. Maybe [a, a, ...])";
            }
        }

        flow from Tfa.value to seq.tfa;
        flow from seq.fta to Fta.value;
    }
    view diagram : FpActivityView {
        @FpViewPresentation {
            :>> name = "sequence";
        }
        doc /*sequence :: T(Fa) ⟶ F(Ta)  (= traverse id)*/
        expose SequenceProcess;
        render fpActivityDiagram;
    }
}

