// SysML v2 — Either pure: implementation activity
// pure :: a ⟶ Either e a
//
// Always wraps the input value in Right. Never returns Left.
// pure is the monadic identity: it injects a successful value into the
// Either context with no error path involved. Wrapping in Left would
// violate the left-identity law (pure a >>= f ≡ f a).

package EitherPureImpl {
    private import FpDiagram::*;

    item def a;

    action def WrapInRight {
        in  a       : a;
        out either_a {
            @FpNodePresentation {
                :>> typeLabel = "Either e a";
            }
        }
    }

    action def EitherPureProcess {
        item a0       : a {
            out value : a;
            @FpNodePresentation {
                :>> role = "value";
                :>> tooltip = "a0 — any plain value to lift into the Either context (the success branch).";
            }
        }
        action wrap     : WrapInRight {
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = "WrapInRight: place a0 in the Right constructor. The error type e is unused but appears in the type.";
            }
        }
        item right_a0 {
            in value;
            @FpNodePresentation {
                :>> label = "Either e a";
                :>> role = "type";
                :>> tooltip = "Right a0 : Either e a — always Right. Producing Left here would break the monad laws.";
            }
        }

        flow from a0.value to wrap.a;
        flow from wrap.either_a to right_a0.value { @FpEdgePresentation { :>> label = "Right a0"; } }
    }
    view diagram : FpActivityView {
        @FpViewPresentation {
            :>> name = "pure";
        }
        doc /*pure :: a ⟶ Either e a   (always wraps in Right, never Left) — also called: return, ok, Ok*/
        expose EitherPureProcess;
        render fpActivityDiagram;
    }
}

