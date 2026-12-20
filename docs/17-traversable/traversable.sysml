// SysML v2 — traversable activity diagram
// Concept: traverse :: (a ⟶ Fb) ⟶ Ta ⟶ F(Tb)
// Diagram type: activity — effectful map function flows in as HOF token

package TraversableActivity {
    private import FpDiagram::*;

    item def ContainerFA;
    item def EffectContA;
    item def Ta;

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
            out value;
            @FpNodePresentation {
                :>> label = "a ⟶ Fb";
                :>> role = "hof";
                :>> tooltip = "(a ⟶ Fb) — effectful mapping fn, received as a data token (HOF)";
            }
        }
        item ta  : Ta {           // traversable container of a's
            out value : Ta;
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
            in value;
            @FpNodePresentation {
                :>> label = "F(Tb)";
                :>> role = "type";
                :>> tooltip = "F(Tb) — container shape T preserved; all effects F collected";
            }
        }

        flow from f.value to trav.f;
        flow from ta.value to trav.ta;
        flow from trav.ftb to ftb.value;
    }

    action def SequenceProcess {
        item tfa : ContainerFA { out value : ContainerFA; }      // T(Fa) — container of effects
        action seq : SequenceOp;
        item fta : EffectContA { in value : EffectContA; }      // F(Ta) — single effect wrapping T

        flow from tfa.value to seq.tfa;
        flow from seq.fta to fta.value;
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

