package LazyEvaluation {
    private import FpDiagram::*;

    action def Compute {
        out result {
            @FpNodePresentation { :>> label = ""; }
        }
    }
    action def Pick {
        in x;
        in y;
        out result {
            @FpNodePresentation { :>> label = ""; }
        }
    }
    action def Force {
        in thunk {
            @FpNodePresentation { :>> label = ""; }
        }
        out result {
            @FpNodePresentation { :>> label = ""; }
        }
    }

    action def EvaluationStrategies {
        action addNow : Compute {
            @FpNodePresentation {
                :>> label = "1 + 1";
                :>> laneId = "eager";
                :>> laneMemberOrder = "0";
                :>> laneLabel = "Eager: evaluate arguments, then call";
            }
        }
        action multiplyNow : Compute {
            @FpNodePresentation {
                :>> label = "2 * 3";
                :>> laneId = "eager";
                :>> laneMemberOrder = "0";
            }
        }
        action pickEager : Pick {
            @FpNodePresentation {
                :>> label = "pick";
                :>> laneId = "eager";
                :>> laneMemberOrder = "1";
            }
        }
        item eagerResult {
            in value;
            @FpNodePresentation {
                :>> label = "2";
                :>> role = "value";
                :>> laneId = "eager";
                :>> laneMemberOrder = "3";
            }
        }

        item addThunk {
            out value;
            @FpNodePresentation {
                :>> label = "thunk: 1 + 1";
                :>> laneId = "lazy";
                :>> laneMemberOrder = "0";
                :>> laneLabel = "Lazy: call, then evaluate what is used";
            }
        }
        item multiplyThunk {
            out value;
            @FpNodePresentation {
                :>> label = "thunk: 2 * 3";
                :>> laneId = "lazy";
                :>> laneMemberOrder = "0";
            }
        }
        action pickLazy : Pick {
            @FpNodePresentation {
                :>> label = "pick";
                :>> laneId = "lazy";
                :>> laneMemberOrder = "1";
            }
        }
        action force : Force {
            @FpNodePresentation {
                :>> label = "force: 1 + 1";
                :>> laneId = "lazy";
                :>> laneMemberOrder = "2";
            }
        }
        item lazyResult {
            in value;
            @FpNodePresentation {
                :>> label = "2";
                :>> role = "value";
                :>> laneId = "lazy";
                :>> laneMemberOrder = "3";
            }
        }

        flow from addNow.result to pickEager.x { @FpEdgePresentation { :>> label = "x = 2"; } }
        flow from multiplyNow.result to pickEager.y { @FpEdgePresentation { :>> label = "y = 6"; } }
        flow from pickEager.result to eagerResult.value;
        flow from addThunk.value to pickLazy.x { @FpEdgePresentation { :>> label = "x"; } }
        flow from multiplyThunk.value to pickLazy.y { @FpEdgePresentation { :>> label = "y"; } }
        flow from pickLazy.result to force.thunk { @FpEdgePresentation { :>> label = "thunk: 1 + 1"; } }
        flow from force.result to lazyResult.value;
    }

    view diagram : FpActivityView {
        @FpViewPresentation { :>> alignLaneColumns = "true"; }
        doc /* Lazy evaluation runs only the argument that is used */
        expose EvaluationStrategies;
        render fpActivityDiagram;
    }
}
