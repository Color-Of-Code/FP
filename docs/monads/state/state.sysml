package StateOverview {
    private import FpDiagram::*;

    item def Int;
    item def s;

    action def RunState {
        in  computation {
            @FpNodePresentation {
                :>> typeLabel = "State s a";
            }
        }
        in  initial     : s;
        out resultState {
            @FpNodePresentation {
                :>> typeLabel = "(a, s)";
            }
        }
    }

    action def StateProcess {
        item computation {
            out value;
            @FpNodePresentation {
                :>> label = "State Int Int";
                :>> role = "function";
                :>> tooltip = "A State computation is a function s ⟶ (a, s); this example increments the counter and returns it.";
            }
        }
        item initial : Int {
            out value : Int;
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
        item result {
            in value;
            @FpNodePresentation {
                :>> label = "(Int, Int)";
                :>> role = "value";
                :>> tooltip = "(result = 1, final state = 1)";
            }
        }

        flow from computation.value to runState.computation { @FpEdgePresentation { :>> label = "State Int Int"; } }
        flow from initial.value to runState.initial { @FpEdgePresentation { :>> label = "Int"; } }
        flow from runState.resultState to result.value { @FpEdgePresentation { :>> label = "(Int, Int)"; } }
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
