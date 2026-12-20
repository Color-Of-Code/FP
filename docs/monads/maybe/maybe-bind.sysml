// SysML v2 — Maybe bind: implementation activity
// Pattern match on ma simultaneously tests the constructor and
// destructures the payload.  The Just branch carries a : a (already
// unwrapped); f is applied and returns Maybe b directly — no re-wrap.
// The Nothing branch short-circuits: the same constructor is propagated
// as Nothing (: Maybe b) without calling f.  Wrapping is pure's job.

package MaybeBindImpl {
    private import FpDiagram::*;

    item def a;

    action def ApplyF {
        in  a0 : a;
        in  f {
            @FpNodePresentation {
                :>> typeLabel = "a ⟶ Maybe b";
            }
        }
        out mb {
            @FpNodePresentation {
                :>> typeLabel = "Maybe b";
            }
        }
    }

    action def MaybeBindProcess {
        // inputs
        item ma {
            out value;
            @FpNodePresentation {
                :>> label = "Maybe a";
                :>> role = "type";
                :>> tooltip = "Maybe a — the input value. Either Just a0 or Nothing.";
            }
        }
        item f {
            out value;
            @FpNodePresentation {
                :>> label = "a ⟶ Maybe b";
                :>> role = "hof";
                :>> tooltip = "(a ⟶ Maybe b) — the continuation. Only called when ma is Just a0.";
            }
        }

        // decision: pattern match — tests constructor AND destructures in one step
        // Just branch  → a : a  (payload already unwrapped by the match)
        // Nothing branch → short-circuit directly to output
        decide matchMa {
            in value;
            out presentValue;
            out absentValue;
            out hasValue : ScalarValues::Boolean;
            @FpNodePresentation {
                :>> tooltip = "Pattern match: simultaneously tests the constructor and destructures the payload.\nJust a0 → a0 (: a) flows directly to f — no separate unwrap step.\nNothing → skip f entirely.";
            }
        }

        // Just path: f consumes the unwrapped payload directly — no separate object
        action apply_f : ApplyF {
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = "Apply f(a0). Returns Maybe b directly — bind never re-wraps. Wrapping is pure's job.";
            }
        }

        // merge both paths
        merge joinResult {
            inout value;
            @FpNodePresentation {
                :>> tooltip = "Merge: both paths produce Maybe b (Just-path result or Nothing short-circuit).";
            }
        }

        // output
        item mb {
            in value;
            @FpNodePresentation {
                :>> label = "Maybe b";
                :>> role = "type";
                :>> tooltip = "Maybe b — the single result of bind.";
            }
        }

        // main flow
        flow from ma.value to matchMa.value;

        // Just branch: decision destructures; the type 'a0 : a' rides on the edge
        flow matchMaToApply_f from matchMa.presentValue to apply_f.a0 { @FpEdgePresentation { :>> label = "Just a0  (a0 : a)"; } }
        first matchMa if matchMa.hasValue then matchMaToApply_f;
        flow from f.value to apply_f.f;
        flow from apply_f.mb to joinResult.value;

        // Nothing branch: short-circuit — same constructor, type shifts to Maybe b
        flow matchMaToJoinResult from matchMa.absentValue to joinResult.value { @FpEdgePresentation { :>> label = "Nothing (: Maybe b)"; } }
        first matchMa if not matchMa.hasValue then matchMaToJoinResult;

        // single output
        flow from joinResult.value to mb.value;
    }
    view diagram : FpActivityView {
        @FpViewPresentation {
            :>> name = "bind";
        }
        doc /*Maybe bind: pattern match unwraps Just or short-circuits Nothing — also called: flatMap, andThen / and_then, SelectMany, chain, >>=*/
        expose MaybeBindProcess;
        render fpActivityDiagram;
    }
}

