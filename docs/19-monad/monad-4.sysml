// SysML v2 — List monad: bind (abstract multiplicity)
// Expresses ∀ a processing without enumerating N concrete steps.

package ListMonadExample {
    private import FpDiagram::*;

    action def ListBindOp {
        in  la {          // List a — each element processed abstractly
            @FpNodePresentation {
                :>> typeLabel = "List a";
            }
        }
        in  f {  // effectful fn, HOF input
            @FpNodePresentation {
                :>> typeLabel = "a ⟶ List b";
            }
        }
        out lb {
            @FpNodePresentation {
                :>> typeLabel = "List b";
            }
        }
    }

    action def ListBindProcess {
        item f {  // effectful fn applied to every element
            out value;
            @FpNodePresentation {
                :>> laneId = "functions";
                :>> laneLabel = "Function";
                :>> laneSlot = "1";
                :>> label = "a ⟶ List b";
                :>> role = "hof";
                :>> tooltip = "(a ⟶ List b) — applied to every element, producing a list per element";
            }
        }
        item La {         // input list — [0..*] elements of type a
            out value;
            @FpNodePresentation {
                :>> laneId = "monad";
                :>> laneLabel = "List";
                :>> laneSlot = "0";
                :>> label = "List a";
                :>> role = "type";
                :>> tooltip = "List a — each element processed by f (∀ a)";
            }
        }
        action 'bind' : ListBindOp {
            @FpNodePresentation {
                :>> laneId = "monad";
                :>> laneSlot = "1";
                :>> role = "function";
                :>> tooltip = ">>= (concatMap): apply f to every element, flatten all resulting lists";
            }
        }
        item Lb {         // flat result — all sublists concatenated
            in value;
            @FpNodePresentation {
                :>> laneId = "monad";
                :>> laneSlot = "2";
                :>> label = "List b";
                :>> role = "type";
                :>> tooltip = "List b — the concatenation of all result lists [0..*]";
            }
        }

        flow from La.value to 'bind'.la { @FpEdgePresentation { :>> label = "∀ a"; } }   // each element flows into bind abstractly
        flow from f.value to 'bind'.f;
        flow from 'bind'.lb to Lb.value { @FpEdgePresentation { :>> label = "[0..*]"; } } // produces zero or more b per element
    }
    view diagram : FpActivityView {
        @FpViewPresentation {
            :>> alignLaneColumns = "true";
            :>> name = "bind";
        }
        doc /*List Monad: bind :: List a ⟶ (a ⟶ List b) ⟶ List b*/
        expose ListBindProcess;
        render fpActivityDiagram;
    }
}

