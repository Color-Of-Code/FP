// SysML v2 — traversable activity diagram
// Concept: traverse :: (a ⟶ Fb) ⟶ Ta ⟶ F(Tb)
// Diagram type: activity — effectful map function flows in as HOF token

package TraversableActivity {
    private import FpDiagram::*;

    action def TraverseOp {
        in  f {  // effectful mapping fn, HOF input
            @FpNodePresentation {
                :>> typeLabel = "a ⟶ Fb";
            }
        }
        in  ta  : Ta;           // traversable container of a's
        out ftb {     // effects collected, T shape kept
            @FpNodePresentation {
                :>> typeLabel = "F(Tb)";
            }
        }
    }

    action def SequenceOp {
        in  tfa : ContainerFA;   // T(Fa)
        out fta : EffectContA;   // F(Ta)
    }

    action def TraverseProcess {
        // HOF input: effectful mapping function
        item f {  // effectful mapping fn
            @FpNodePresentation {
                :>> label = "a ⟶ Fb";
                :>> role = "hof";
                :>> tooltip = "(a ⟶ Fb) — effectful mapping fn, received as a data token (HOF)";
            }
        }
        item ta  : Ta {           // traversable container of a's
            @FpNodePresentation {
                :>> role = "type";
                :>> tooltip = "Ta — traversable container of a's";
            }
        }
        action trav : TraverseOp {
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = "traverse: maps each element with f, collects effects into outer F";
            }
        }
        item ftb {     // effects collected, T shape kept
            @FpNodePresentation {
                :>> label = "F(Tb)";
                :>> role = "type";
                :>> tooltip = "F(Tb) — container shape T preserved; all effects F collected";
            }
        }

        flow from f   to trav;
        flow from ta  to trav;
        flow from trav to ftb;
    }

    action def SequenceProcess {
        item tfa : ContainerFA;      // T(Fa) — container of effects
        action seq : SequenceOp;
        item fta : EffectContA;      // F(Ta) — single effect wrapping T

        flow from tfa to seq;
        flow from seq to fta;
    }
    view diagram : FpActivityView {
        @FpViewPresentation {
            :>> name = "traverse";
        }
        doc /*traverse :: (a ⟶ Fb) ⟶ Ta ⟶ F(Tb)*/
        expose TraverseProcess;
        render fpActivityDiagram;
    }
}

