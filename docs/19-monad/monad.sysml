// SysML v2 — monad bind activity diagram
// Concept: bind (>>=) :: Ma ⟶ (a ⟶ Mb) ⟶ Mb, and chaining
// Diagram type: activity — shows monadic value + HOF flowing into bind, chain

package MonadActivity {
    private import FpDiagram::*;

    item def Ma;
    item def Mb;
    item def Mc;

    action def BindOp {
        in  ma : Ma;             // monadic value
        in  f {  // effectful fn, HOF input
            @FpNodePresentation {
                :>> typeLabel = "a ⟶ Mb";
            }
        }
        out mb : Mb;
    }

    action def MonadChain {
        // input values
        item Ma  : Ma {           // initial wrapped value
            out value : Ma;
            @FpNodePresentation {
                :>> role = "type";
                :>> tooltip = "Ma — the initial wrapped value";
            }
        }
        item f {  // HOF: first step function
            out value;
            @FpNodePresentation {
                :>> label = "a ⟶ Mb";
                :>> role = "hof";
                :>> tooltip = "(a ⟶ Mb) — effectful function, received as a data token (HOF)";
            }
        }
        item g {  // HOF: second step function
            out value;
            @FpNodePresentation {
                :>> label = "b ⟶ Mc";
                :>> role = "hof";
                :>> tooltip = "(b ⟶ Mc) — second step function, also a HOF input";
            }
        }

        // bind actions
        action bind1 : BindOp {
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = ">>= : unwraps Ma, applies f, produces Mb";
            }
        }
        action bind2 : BindOp {
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = ">>= : unwraps Mb, applies g, produces Mc";
            }
        }

        // intermediate and final monadic values
        item Mb  : Mb {           // result of first bind
            inout value : Mb;
            @FpNodePresentation {
                :>> role = "type";
            }
        }
        item Mc  : Mc {           // result of second bind (final)
            in value : Mc;
            @FpNodePresentation {
                :>> role = "type";
                :>> tooltip = "Mc — final result, effects from all steps collected";
            }
        }

        // object flows — data token movement
        flow from Ma.value to bind1.ma;
        flow from f.value to bind1.f;
        flow from bind1.mb to Mb.value;

        flow from Mb.value to bind2.ma;
        flow from g.value to bind2.f;
        flow from bind2.mb to Mc.value;

        // control flow — bind1 completes before bind2 begins
        first bind1 then bind2;
    }
    view diagram : FpActivityView {
        @FpViewPresentation {
            :>> name = ">>=";
        }
        doc /*Monad: Ma >>= (a ⟶ Mb) >>= (b ⟶ Mc)*/
        expose MonadChain;
        render fpActivityDiagram;
    }
}

