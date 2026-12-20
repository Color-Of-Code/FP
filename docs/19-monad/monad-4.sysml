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
        item La {         // input list — [0..*] elements of type a
            @FpNodePresentation {
                :>> label = "List a";
                :>> role = "type";
                :>> tooltip = "List a — each element processed by f (∀ a)";
            }
        }
        item f {  // effectful fn applied to every element
            @FpNodePresentation {
                :>> label = "a ⟶ List b";
                :>> role = "hof";
                :>> tooltip = "(a ⟶ List b) — applied to every element, producing a list per element";
            }
        }
        action 'bind' : ListBindOp {
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = ">>= (concatMap): apply f to every element, flatten all resulting lists";
            }
        }
        item Lb {         // flat result — all sublists concatenated
            @FpNodePresentation {
                :>> label = "List b";
                :>> role = "type";
                :>> tooltip = "List b — the concatenation of all result lists [0..*]";
            }
        }

        flow from La   to 'bind' : "∀ a";   // each element flows into bind abstractly
        flow from f    to 'bind';
        flow from 'bind' to Lb   : "[0..*]"; // produces zero or more b per element
    }
    view diagram : FpActivityView {
        @FpViewPresentation {
            :>> name = "bind";
        }
        doc /*List Monad: bind :: List a ⟶ (a ⟶ List b) ⟶ List b*/
        expose ListBindProcess;
        render fpActivityDiagram;
    }
}

