package StateOverview {
    private import FpDiagram::*;

    action def RunState {
        in  computation : "State s a";
        in  initial     : s;
        out resultState : "(a, s)";
    }

    action def StateProcess {
        item computation : "State Int Int" {
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = "A State computation is a function s ⟶ (a, s); this example increments the counter and returns it.";
            }
        }
        item initial : Int {
            @FpNodePresentation {
                :>> role = "value";
                :>> tooltip = "Initial counter state s₀ = 0.";
            }
        }
        action runState : RunState {
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = "Run the computation with s₀. The output pair contains both the result and final state.";
            }
        }
        item result : "(Int, Int)" {
            @FpNodePresentation {
                :>> role = "value";
                :>> tooltip = "(result = 1, final state = 1)";
            }
        }

        flow from computation to runState : "State Int Int";
        flow from initial to runState : Int;
        flow from runState to result : "(Int, Int)";
    }

    view diagram : FpActivityView {
        @FpViewPresentation {
            :>> name = "State";
            :>> direction = "LR";
        }
        doc /*Running a State computation returns both its value and updated state*/
        expose StateProcess;
        render fpActivityDiagram;
    }
}
