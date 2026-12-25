// SysML v2 — Maybe monad: bind example

package MaybeMonadExample {
    private import FpDiagram::*;

    item def MaybeA;
    item def MaybeB;

    action def MaybeBindOp {
        in  ma : MaybeA;           // Maybe a — Just a or Nothing
        in  f {  // effectful fn, HOF input
            @FpNodePresentation {
                :>> typeLabel = "a ⟶ Maybe b";
            }
        }
        out mb : MaybeB;
    }

    action def MaybeBindProcess {
        item f {  // effectful fn, HOF input
            out value;
            @FpNodePresentation {
                :>> laneId = "functions";
                :>> laneLabel = "Function";
                :>> laneSlot = "1";
                :>> label = "a ⟶ Maybe b";
                :>> role = "hof";
                :>> tooltip = "(a ⟶ Maybe<b>) — effectful function, applied only if Ma is Just";
            }
        }
        item Ma   : MaybeA {           // Maybe a — Just a or Nothing
            out value : MaybeA;
            @FpNodePresentation {
                :>> laneId = "monad";
                :>> laneLabel = "Maybe";
                :>> laneSlot = "0";
                :>> role = "type";
                :>> tooltip = "Maybe<a> — Nothing propagates automatically (short-circuit)";
            }
        }
        action 'bind' : MaybeBindOp {
            @FpNodePresentation {
                :>> laneId = "monad";
                :>> laneSlot = "1";
                :>> role = "function";
                :>> tooltip = ">>= : Nothing → Nothing ; Just a → f a";
            }
        }
        item Mb   : MaybeB {           // Maybe b — result
            in value : MaybeB;
            @FpNodePresentation {
                :>> laneId = "monad";
                :>> laneSlot = "2";
                :>> role = "type";
                :>> tooltip = "Maybe<b> — Nothing or Just (result of f a)";
            }
        }

        flow from Ma.value to 'bind'.ma;
        flow from f.value to 'bind'.f;
        flow from 'bind'.mb to Mb.value;
    }
    view diagram : FpActivityView {
        @FpViewPresentation {
            :>> alignLaneColumns = "true";
            :>> name = "bind";
        }
        doc /*Maybe Monad: bind :: Maybe a ⟶ (a ⟶ Maybe b) ⟶ Maybe b*/
        expose MaybeBindProcess;
        render fpActivityDiagram;
    }
}

