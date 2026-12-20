// SysML v2 — List bind: implementation activity (concatMap)
// Shows f applied to EACH element individually, then all results flattened into one list.
// Three concrete elements (a1, a2, a3) make the "every element" contract visible.

package ListBindImpl {
    private import FpDiagram::*;

    item def a;

    action def ApplyToElem {
        in  a_val : a;
        in  f {
            @FpNodePresentation {
                :>> typeLabel = "a ⟶ List b";
            }
        }
        out sub_b {  // per-element sub-list (may be empty, one, or many)
            @FpNodePresentation {
                :>> typeLabel = "List b";
            }
        }
    }

    action def Flatten {
        in  sub1 {
            @FpNodePresentation {
                :>> typeLabel = "List b";
            }
        }
        in  sub2 {
            @FpNodePresentation {
                :>> typeLabel = "List b";
            }
        }
        in  sub3 {
            @FpNodePresentation {
                :>> typeLabel = "List b";
            }
        }
        out flat {  // all sub-lists concatenated
            @FpNodePresentation {
                :>> typeLabel = "List b";
            }
        }
    }

    action def ListBindProcess {
        item la {          // input: all elements
            out value;
            @FpNodePresentation {
                :>> label = "List a";
                :>> role = "type";
                :>> tooltip = "List a — every element is independently processed. Empty list short-circuits: no elements, no calls.";
            }
        }
        item f {
            out value;
            @FpNodePresentation {
                :>> label = "a ⟶ List b";
                :>> role = "hof";
                :>> tooltip = "(a ⟶ List b) — called for EVERY element. Each call may return [], [b], or [b1, b2, ...] — any size.";
            }
        }
        item a1    : a {                 // element 1
            inout value : a;
            @FpNodePresentation {
                :>> role = "value";
                :>> tooltip = "First element of List a";
            }
        }
        item a2    : a {                 // element 2
            inout value : a;
            @FpNodePresentation {
                :>> role = "value";
                :>> tooltip = "Second element of List a";
            }
        }
        item a3    : a {                 // element 3
            inout value : a;
            @FpNodePresentation {
                :>> role = "value";
                :>> tooltip = "Third element of List a";
            }
        }
        action app1  : ApplyToElem {
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = "f(a1) — sub-list of b values for the first element (0 or more results)";
            }
        }
        action app2  : ApplyToElem {
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = "f(a2) — sub-list of b values for the second element (0 or more results)";
            }
        }
        action app3  : ApplyToElem {
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = "f(a3) — sub-list of b values for the third element (0 or more results)";
            }
        }
        item sub1 {          // results for a1
            inout value;
            @FpNodePresentation {
                :>> label = "List b";
                :>> role = "type";
                :>> tooltip = "List b — all b values produced for a1. May be empty.";
            }
        }
        item sub2 {          // results for a2
            inout value;
            @FpNodePresentation {
                :>> label = "List b";
                :>> role = "type";
                :>> tooltip = "List b — all b values produced for a2. May be empty.";
            }
        }
        item sub3 {          // results for a3
            inout value;
            @FpNodePresentation {
                :>> label = "List b";
                :>> role = "type";
                :>> tooltip = "List b — all b values produced for a3. May be empty.";
            }
        }
        action flatten : Flatten {
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = "Concatenate: sub1 ++ sub2 ++ sub3. This is the key step: all branches merged into one flat List b.";
            }
        }
        item lb {          // flattened output
            in value;
            @FpNodePresentation {
                :>> label = "List b";
                :>> role = "type";
                :>> tooltip = "List b — the complete output: sub1 ++ sub2 ++ sub3. Non-determinism is preserved as multiple values.";
            }
        }

        flow from la.value to a1.value { @FpEdgePresentation { :>> label = "∀ a"; } }
        flow from la.value to a2.value { @FpEdgePresentation { :>> label = "∀ a"; } }
        flow from la.value to a3.value { @FpEdgePresentation { :>> label = "∀ a"; } }

        flow from a1.value to app1.a_val;
        flow from f.value to app1.f;
        flow from app1.sub_b to sub1.value;

        flow from a2.value to app2.a_val;
        flow from f.value to app2.f;
        flow from app2.sub_b to sub2.value;

        flow from a3.value to app3.a_val;
        flow from f.value to app3.f;
        flow from app3.sub_b to sub3.value;

        flow from sub1.value to flatten.sub1;
        flow from sub2.value to flatten.sub2;
        flow from sub3.value to flatten.sub3;
        flow from flatten.flat to lb.value;

        first app1 then app2;
        first app2 then app3;
        first app3 then flatten;
    }
    view diagram : FpActivityView {
        @FpViewPresentation {
            :>> name = "bind";
        }
        doc /*List bind (concatMap): apply f to every element, concatenate all results — also called: flatMap, SelectMany, List.collect, >>=*/
        expose ListBindProcess;
        render fpActivityDiagram;
    }
}

