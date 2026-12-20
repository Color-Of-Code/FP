// SysML v2 — monad bind activity diagram
// Concept: bind (>>=) :: Ma ⟶ (a ⟶ Mb) ⟶ Mb, and chaining
// Diagram type: activity — shows monadic value + HOF flowing into bind, chain

package MonadActivity {
    private import FpDiagram::*;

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
            @FpNodePresentation {
                :>> role = "type";
                :>> tooltip = "Ma — the initial wrapped value";
            }
        }
        item f {  // HOF: first step function
            @FpNodePresentation {
                :>> label = "a ⟶ Mb";
                :>> role = "hof";
                :>> tooltip = "(a ⟶ Mb) — effectful function, received as a data token (HOF)";
            }
        }
        item g {  // HOF: second step function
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
            @FpNodePresentation {
                :>> role = "type";
            }
        }
        item Mc  : Mc {           // result of second bind (final)
            @FpNodePresentation {
                :>> role = "type";
                :>> tooltip = "Mc — final result, effects from all steps collected";
            }
        }

        // object flows — data token movement
        flow from Ma   to bind1;
        flow from f    to bind1;
        flow from bind1 to Mb;

        flow from Mb   to bind2;
        flow from g    to bind2;
        flow from bind2 to Mc;

        // control flow — bind1 completes before bind2 begins
        succession bind1 then bind2;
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

