// SysML v2 — List monad: bind (abstract multiplicity)
// Expresses ∀ a processing without enumerating N concrete steps.

package ListMonadExample {
    private import FpDiagram::*;

    action def ListBindOp {
        in  la : "List a";          // List a — each element processed abstractly
        in  f  : "a ⟶ List b";  // effectful fn, HOF input
        out lb : "List b";
    }

    action def ListBindProcess {
        item La   : "List a" {         // input list — [0..*] elements of type a
            @FpNodePresentation {
                :>> role = "type";
                :>> tooltip = "List a — each element processed by f (∀ a)";
            }
        }
        item f    : "a ⟶ List b" {  // effectful fn applied to every element
            @FpNodePresentation {
                :>> role = "hof";
                :>> tooltip = "(a ⟶ List b) — applied to every element, producing a list per element";
            }
        }
        action bind : ListBindOp {
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = ">>= (concatMap): apply f to every element, flatten all resulting lists";
            }
        }
        item Lb   : "List b" {         // flat result — all sublists concatenated
            @FpNodePresentation {
                :>> role = "type";
                :>> tooltip = "List b — the concatenation of all result lists [0..*]";
            }
        }

        flow from La   to bind : "∀ a";   // each element flows into bind abstractly
        flow from f    to bind;
        flow from bind to Lb   : "[0..*]"; // produces zero or more b per element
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

