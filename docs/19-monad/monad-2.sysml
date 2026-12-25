// SysML v2 — monad: pure and bind (single-step) activity diagrams

package MonadPureBind {
    private import FpDiagram::*;

    item def Ma;
    item def Mb;
    item def a;

    action def PureLift {
        in  a  : a;   // plain value
        out Ma : Ma;  // lifted into monad
    }

    action def BindStep {
        in  ma : Ma;             // monadic value
        in  f {  // effectful fn, HOF input
            @FpNodePresentation {
                :>> typeLabel = "a ⟶ Mb";
            }
        }
        out mb : Mb;
    }

    action def PureProcess {
        item a  : a { out value : a; }    // plain value
        action pur : PureLift;
        item Ma : Ma {   // lifted into monad
            in value : Ma;
            @FpNodePresentation {
                :>> role = "type";
                :>> tooltip = "Ma — the monadic value to unwrap";
            }
        }

        flow from a.value to pur.a;
        flow from pur.Ma to Ma.value;
    }

    action def BindProcess {
        item f {  // effectful function, HOF input
            out value;
            @FpNodePresentation {
                :>> laneId = "functions";
                :>> laneLabel = "Function";
                :>> laneSlot = "1";
                :>> label = "a ⟶ Mb";
                :>> role = "hof";
                :>> tooltip = "(a ⟶ Mb) — effectful function, passed as a data token (HOF)";
            }
        }
        item Ma   : Ma {            // monadic value to unwrap
            out value : Ma;
            @FpNodePresentation {
                :>> laneId = "monad";
                :>> laneLabel = "Monad M";
                :>> laneSlot = "0";
                :>> role = "type";
                :>> tooltip = "Ma — the monadic value to unwrap";
            }
        }
        action 'bind' : BindStep {
            @FpNodePresentation {
                :>> laneId = "monad";
                :>> laneSlot = "1";
                :>> role = "function";
                :>> tooltip = "bind: unwraps a from Ma, applies f, returns Mb. Per-language aliases: flatMap, andThen / and_then, SelectMany, .then, >>=.";
            }
        }
        item Mb   : Mb {            // result
            in value : Mb;
            @FpNodePresentation {
                :>> laneId = "monad";
                :>> laneSlot = "2";
                :>> role = "type";
                :>> tooltip = "Mb — the result of applying the effectful function";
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
        doc /*pure :: a ⟶ Ma  |  bind :: Ma ⟶ (a ⟶ Mb) ⟶ Mb*/
        expose BindProcess;
        render fpActivityDiagram;
    }
}

