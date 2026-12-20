// SysML v2 — Maybe monad: bind example

package MaybeMonadExample {
    private import FpDiagram::*;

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
        item Ma   : MaybeA {           // Maybe a — Just a or Nothing
            @FpNodePresentation {
                :>> role = "type";
                :>> tooltip = "Maybe<a> — Nothing propagates automatically (short-circuit)";
            }
        }
        item f {  // effectful fn, HOF input
            @FpNodePresentation {
                :>> label = "a ⟶ Maybe b";
                :>> role = "hof";
                :>> tooltip = "(a ⟶ Maybe<b>) — effectful function, applied only if Ma is Just";
            }
        }
        action 'bind' : MaybeBindOp {
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = ">>= : Nothing → Nothing ; Just a → f a";
            }
        }
        item Mb   : MaybeB {           // Maybe b — result
            @FpNodePresentation {
                :>> role = "type";
                :>> tooltip = "Maybe<b> — Nothing or Just (result of f a)";
            }
        }

        flow from Ma to 'bind';
        flow from f  to 'bind';
        flow from 'bind' to Mb;
    }
    view diagram : FpActivityView {
        @FpViewPresentation {
            :>> name = "bind";
        }
        doc /*Maybe Monad: bind :: Maybe a ⟶ (a ⟶ Maybe b) ⟶ Maybe b*/
        expose MaybeBindProcess;
        render fpActivityDiagram;
    }
}

