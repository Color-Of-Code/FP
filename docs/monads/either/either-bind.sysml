// SysML v2 — Either bind: implementation activity
//
// Pattern-match on ea simultaneously tests the constructor AND
// destructures the payload:
//   Right a0  →  a0 : a   is available immediately; pass to f.
//                f returns Either e b directly — bind never re-wraps.
//                f's own result may itself be Right b' or Left e';
//                bind passes it through unchanged either way.
//   Left  e0  →  short-circuit: f is NEVER invoked.  The error value e0
//                is preserved exactly; only the static type widens from
//                Left e to Either e b (the e component is identical).
//
// Both branches converge at a merge into the single output ec : Either e b.
// This is the key correctness property of Either bind: short-circuit on
// Left, propagate the error verbatim, never invent a new error, never
// swallow one.

package EitherBindImpl {
    private import FpDiagram::*;

    item def a;
    item def e;

    action def ApplyF {
        in  a0 : a;
        in  f {
            @FpNodePresentation {
                :>> typeLabel = "a ⟶ Either e b";
            }
        }
        out eb {          // whatever f returns: Right b' or Left e'
            @FpNodePresentation {
                :>> typeLabel = "Either e b";
            }
        }
    }

    action def WidenLeft {
        in  e0    : e;
        out eLeft {       // = Left e0, retyped from Left e to Either e b
            @FpNodePresentation {
                :>> typeLabel = "Either e b";
            }
        }
    }

    action def EitherBindProcess {
        // inputs
        item ea {
            out value;
            @FpNodePresentation {
                :>> label = "Either e a";
                :>> role = "type";
                :>> tooltip = "Either e a — the input.  Either Right a0 (success carrying a value of type a) or Left e0 (failure carrying an error value of type e).";
            }
        }
        item f {
            out value;
            @FpNodePresentation {
                :>> label = "a ⟶ Either e b";
                :>> role = "hof";
                :>> tooltip = "(a ⟶ Either e b) — the continuation.  Invoked ONLY on the Right branch.  Skipped entirely when ea is Left.";
            }
        }

        // pattern match: tests the constructor AND destructures both payloads
        decide matchEa {
            in value;
            out rightValue;
            out leftError;
            out isRight : ScalarValues::Boolean;
            @FpNodePresentation {
                :>> tooltip = "Pattern match on the sum-type constructor.\n  Right a0 → a0 : a flows directly into f (no separate unwrap step).\n  Left  e0 → e0 : e flows directly into widen; the right branch is skipped.\nExactly one branch fires per invocation; the runtime never executes both.";
            }
        }

        // Right path — destructured a0 : a flows directly into f
        action apply_f : ApplyF {
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = "Apply f(a0).  f returns Either e b directly (Right b' or Left e').  bind does NOT inspect f's result — whatever f returned is forwarded unchanged.  This is what makes bind compositional: a Left arising inside f propagates exactly the same way as a Left arising before f.";
            }
        }

        // Left path — destructured e0 : e flows directly into widen
        action widen    : WidenLeft {
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = "Re-tag the Left constructor: the runtime VALUE Left e0 stays bit-identical, but the static type widens from Left e to Either e b so it unifies with the Right branch's output type at the merge.  No allocation, no transformation — only the type changes.";
            }
        }

        // both branches converge here
        merge joinResult {
            inout value;
            @FpNodePresentation {
                :>> tooltip = "Merge node — both branches produce a value of the SAME type Either e b.  Exactly one inflow fires per invocation; the merge is a control-flow join, not a runtime choice.";
            }
        }

        // single output
        item ec {
            in value;
            @FpNodePresentation {
                :>> label = "Either e b";
                :>> role = "type";
                :>> tooltip = "Either e b — the single result of bind.  Carries either f's output (when ea was Right) or the original error e0 (when ea was Left).";
            }
        }

        // ── main flow ────────────────────────────────────────────
        flow from ea.value to matchEa.value;

        // Right branch: destructured a0 flows directly into f
        flow matchEaToApply_f from matchEa.rightValue to apply_f.a0 { @FpEdgePresentation { :>> label = "Right a0  (a0 : a)"; } }
        first matchEa if matchEa.isRight then matchEaToApply_f;
        flow from f.value to apply_f.f;
        flow from apply_f.eb to joinResult.value { @FpEdgePresentation { :>> label = "f(a0) — Right b' or Left e'"; } }

        // Left branch: destructured e0 flows directly into widen (UNCHANGED, only type widens)
        flow matchEaToWiden from matchEa.leftError to widen.e0 { @FpEdgePresentation { :>> label = "Left e0  (e0 : e, f skipped)"; } }
        first matchEa if not matchEa.isRight then matchEaToWiden;
        flow from widen.eLeft to joinResult.value { @FpEdgePresentation { :>> label = "Left e0 : Either e b"; } }

        // single output
        flow from joinResult.value to ec.value;

        // ── notes (UML-style annotations pinned to specific nodes) ──
        @FpNodePresentation about shortCircuit {
            :>> role = "note";
        }
        comment shortCircuit about matchEa /* Pattern match short-circuits:\nLeft skips f entirely. */
        @FpNodePresentation about errorIdentity {
            :>> role = "note";
        }
        comment errorIdentity about widen /* Type widens, value preserved bit-identical.\nThis is what 'error preserved verbatim' means. */
        @FpNodePresentation about fResultPassThrough {
            :>> role = "note";
        }
        comment fResultPassThrough about apply_f /* Whatever f returns (Right b' or Left e')\nis forwarded UNCHANGED — bind never\ninspects or rewraps f's result. */
    }
    view diagram : FpActivityView {
        @FpViewPresentation {
            :>> name = "bind";
        }
        doc /*Either bind — also called: andThen / and_then, Bind, flatMap, >>=*/
        expose EitherBindProcess;
        render fpActivityDiagram;
    }
}

