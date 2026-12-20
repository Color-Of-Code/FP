// SysML v2 — List motivation: WITHOUT the List monad (bind)
//
// Cartesian product written as a nested loop.  Each extra dimension
// adds another nesting level, another `for`, another append into a
// shared accumulator.  Indentation tracks dimension count; the result
// list is built by side effect.

package ListMotivationWithout {
    private import FpDiagram::*;

    item def A;
    item def B;

    action def OuterLoop {
        in  xs {
            @FpNodePresentation {
                :>> typeLabel = "[A]";
            }
        }
        out _  : A {
            @FpNodePresentation {
                :>> label = "";
            }
        }
    }

    action def InnerLoop {
        in  ys {
            @FpNodePresentation {
                :>> typeLabel = "[B]";
            }
        }
        out _  : B {
            @FpNodePresentation {
                :>> label = "";
            }
        }
    }

    action def AppendPair {
        in  x : A;
        in  y : B;
        out _ {
            @FpNodePresentation {
                :>> typeLabel = "[(A, B)]";
                :>> label = "";
            }
        }
    }

    action def CartesianWithout {
        // inputs
        item xs {
            out value;
            @FpNodePresentation {
                :>> label = "[A]";
                :>> role = "value";
                :>> tooltip = "xs : [A] — the first list, iterated by the outer loop.";
            }
        }
        item ys {
            out value;
            @FpNodePresentation {
                :>> label = "[B]";
                :>> role = "value";
                :>> tooltip = "ys : [B] — the second list, iterated by the inner loop for every x.";
            }
        }

        // two nested loops + a manual append into a shared accumulator
        action outer  : OuterLoop {
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = "for x in xs — outer loop opens scope for x.";
            }
        }
        action inner  : InnerLoop {
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = "for y in ys — inner loop nested inside; each extra dimension means one more nesting level.";
            }
        }
        action append : AppendPair {
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = "result.append((x, y)) — manual mutation of a shared accumulator. Easy to forget; easy to break.";
            }
        }

        // output
        item result {
            in value;
            @FpNodePresentation {
                :>> label = "[(A, B)]";
                :>> role = "type";
                :>> tooltip = "[(A, B)] — the result list built by side effect. Adding a 3rd dimension means rewriting the whole structure.";
            }
        }

        flow from xs.value to outer.xs;
        flow from outer._ to inner.ys { @FpEdgePresentation { :>> label = "for x in xs"; } }
        flow from ys.value to inner.ys;
        flow from inner._ to append.x { @FpEdgePresentation { :>> label = "for y in ys"; } }
        flow from append._ to result.value { @FpEdgePresentation { :>> label = "result.append((x, y))"; } }
    }
    view diagram : FpActivityView {
        @FpViewPresentation {
            :>> name = "cartesian";
        }
        doc /*Without bind: one nested loop level per Cartesian dimension*/
        expose CartesianWithout;
        render fpActivityDiagram;
    }
}

