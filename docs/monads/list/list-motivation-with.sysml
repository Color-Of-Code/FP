// SysML v2 — List motivation: WITH the List monad (bind + pure)
//
// In the list monad, bind is flatMap:
//   pure  : a → [a]                     — singleton list
//   (>>=) : [a] → (a → [b]) → [b]       — apply f to each element, concatenate
//
// A two-axis Cartesian product is naturally TWO nested binds plus a
// pure at the bottom:
//   xs >>= \x ->
//     ys >>= \y ->
//       pure (x, y)
//
// Adding a third axis is one new bind line — not a new nested loop
// level.  In the diagram each bind is its own action node and the
// per-element continuation is an HOF side-input.  The inner bind +
// pure live inside outerFn (annotated below).

package ListMotivationWith {
    private import FpDiagram::*;

    item def a;

    // pure : a → [a]
    action def Pure {
        in  a : a;
        out _ {
            @FpNodePresentation {
                :>> typeLabel = "[a]";
                :>> label = "";
            }
        }
    }

    // bind : [a] → (a → [b]) → [b]
    action def Bind {
        in  ma {
            @FpNodePresentation {
                :>> typeLabel = "[a]";
            }
        }
        in  f {
            @FpNodePresentation {
                :>> typeLabel = "a ⟶ [b]";
            }
        }
        out _ {
            @FpNodePresentation {
                :>> typeLabel = "[b]";
                :>> label = "";
            }
        }
    }

    action def CartesianWith {
        // inputs
        item xs {
            out value;
            @FpNodePresentation {
                :>> label = "[A]";
                :>> role = "value";
                :>> tooltip = "[A] — first list. Outer iteration.";
                :>> laneId = "plain";
                :>> laneLabel = "Plain values & functions";
                :>> laneOrder = "0";
                :>> laneMemberOrder = "0";
            }
        }
        item ys {
            out value;
            @FpNodePresentation {
                :>> label = "[B]";
                :>> role = "value";
                :>> tooltip = "[B] — second list. Inner iteration (under each x).";
                :>> laneId = "plain";
                :>> laneLabel = "Plain values & functions";
                :>> laneOrder = "0";
                :>> laneMemberOrder = "1";
            }
        }

        // outer bind: xs >>= outerFn
        // outerFn = λx. ys >>= λy. pure (x, y)
        item outerFn {
            out value;
            @FpNodePresentation {
                :>> label = "A ⟶ [(A, B)]";
                :>> role = "hof";
                :>> tooltip = "λx. ys >>= λy. pure (x, y). HOF argument to the outer bind — its input is A, not [A].";
                :>> laneId = "plain";
                :>> laneLabel = "Plain values & functions";
                :>> laneOrder = "0";
                :>> laneMemberOrder = "2";
            }
        }
        action bindOuter : Bind {
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = ">>= : applies outerFn to every element of xs and concatenates the results.";
                :>> laneId = "monad";
                :>> laneLabel = "List monad";
                :>> laneOrder = "1";
                :>> laneMemberOrder = "0";
            }
        }

        // outerFn is itself built from an inner bind and pure;
        // shown here as side actions referenced by outerFn.
        action bindInner : Bind {
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = ">>= : the inner bind that lives inside outerFn — applies innerFn to every element of ys.";
                :>> laneId = "monad";
                :>> laneLabel = "List monad";
                :>> laneOrder = "1";
                :>> laneMemberOrder = "1";
            }
        }
        item innerFn {
            out value;
            @FpNodePresentation {
                :>> label = "B ⟶ [(A, B)]";
                :>> role = "hof";
                :>> tooltip = "λy. pure (x, y). HOF argument to the inner bind — captures x from outerFn's scope.";
                :>> laneId = "plain";
                :>> laneLabel = "Plain values & functions";
                :>> laneOrder = "0";
                :>> laneMemberOrder = "3";
            }
        }
        action purePair  : Pure {
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = "pure : (A, B) → [(A, B)]. Lifts the single pair (x, y) into a singleton list.";
                :>> laneId = "monad";
                :>> laneLabel = "List monad";
                :>> laneOrder = "1";
                :>> laneMemberOrder = "2";
            }
        }

        // output
        item result {
            in value;
            @FpNodePresentation {
                :>> label = "[(A, B)]";
                :>> role = "type";
                :>> tooltip = "[(A, B)] — the Cartesian product as a flat list. One more axis = one more bind line.";
                :>> laneId = "plain";
                :>> laneLabel = "Plain values & functions";
                :>> laneOrder = "0";
                :>> laneMemberOrder = "4";
            }
        }

        // main flow: the only thing on the linear path is xs → bindOuter → result
        flow from xs.value to bindOuter.ma { @FpEdgePresentation { :>> label = "[A]"; } }
        flow from outerFn.value to bindOuter.f;
        flow from bindOuter._ to result.value { @FpEdgePresentation { :>> label = "[(A, B)]"; } }

        // outerFn's body: ys >>= innerFn   (innerFn = λy. pure (x, y))
        flow from ys.value to bindInner.ma { @FpEdgePresentation { :>> label = "[B]"; } }
        flow from innerFn.value to bindInner.f;

        // innerFn's body: pure (x, y)
        flow from purePair._ to result.value { @FpEdgePresentation { :>> label = "(via inner bind)"; } }

        // ── Swimlanes ───────────────────────────────────────────────────────

    }
    view diagram : FpActivityView {
        @FpViewPresentation {
            :>> name = "cartesian";
        }
        doc /*With pure + bind: nested binds = nested loops; one bind per Cartesian axis*/
        expose CartesianWith;
        render fpActivityDiagram;
    }
}

