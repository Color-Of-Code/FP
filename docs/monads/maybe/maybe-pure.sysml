// SysML v2 — Maybe pure: implementation activity
// pure :: a ⟶ Maybe a
//
// Always wraps the input value in Just.  Never returns Nothing.
// This is the lifting operation — it places any plain value into the
// Maybe context so it can participate in bind chains.
// Pairs with bind to complete the Maybe monad interface.

package MaybePureImpl {
    private import FpDiagram::*;

    action def WrapInJust {
        in  a      : a;
        out maybe_a {
            @FpNodePresentation {
                :>> typeLabel = "Maybe a";
            }
        }
    }

    action def MaybePureProcess {
        // input: any plain value
        item a0 : a {
            @FpNodePresentation {
                :>> role = "value";
                :>> tooltip = "a0 — any plain value to be lifted into the Maybe context.";
            }
        }

        // wrap in Just
        action wrap : WrapInJust {
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = "WrapInJust: place a0 inside Just. This is the only thing pure does — no logic, no failure.";
            }
        }

        // output: always Just a0, never Nothing
        item just_a0 {
            @FpNodePresentation {
                :>> label = "Maybe a";
                :>> role = "type";
                :>> tooltip = "Just a0 : Maybe a — always Just. pure never produces Nothing; that would violate the monad laws.";
            }
        }

        flow from a0 to wrap;
        flow from wrap to just_a0 : "Just a0";
    }
    view diagram : FpActivityView {
        @FpViewPresentation {
            :>> name = "pure";
        }
        doc /*pure :: a ⟶ Maybe a   (always wraps in Just, never Nothing) — also called: return, of, Some, Just*/
        expose MaybePureProcess;
        render fpActivityDiagram;
    }
}

