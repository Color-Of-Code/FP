package LazyEvaluation {
    private import FpDiagram::*;

    action def EvaluateNow {
        in arguments {
            @FpNodePresentation {
                :>> typeLabel = "1 + 1, 2 * 3";
            }
        }
        out _ {
            @FpNodePresentation {
                :>> typeLabel = "2, 6";
                :>> label = "";
            }
        }
    }
    action def CallWithValues {
        in arguments {
            @FpNodePresentation {
                :>> typeLabel = "2, 6";
            }
        }
        out _ {
            @FpNodePresentation {
                :>> typeLabel = "f(2, 6)";
                :>> label = "";
            }
        }
    }
    action def Defer {
        in arguments {
            @FpNodePresentation {
                :>> typeLabel = "1 + 1, 2 * 3";
            }
        }
        out _ {
            @FpNodePresentation {
                :>> typeLabel = "thunks";
                :>> label = "";
            }
        }
    }
    action def Demand {
        in thunks {
            @FpNodePresentation {
                :>> typeLabel = "thunks";
            }
        }
        out _ {
            @FpNodePresentation {
                :>> typeLabel = "only the demanded argument is forced";
                :>> label = "";
            }
        }
    }
    action def Take {
        in stream {
            @FpNodePresentation {
                :>> typeLabel = "0 : 1 : 2 : …";
            }
        }
        in count {
            @FpNodePresentation {
                :>> typeLabel = "5";
            }
        }
        out _ {
            @FpNodePresentation {
                :>> typeLabel = "[0, 1, 2, 3, 4]";
                :>> label = "";
            }
        }
    }

    action def EvaluationStrategies {
        item expressions {
            out value;
            @FpNodePresentation {
                :>> label = "f(1 + 1, 2 * 3)";
            }
        }
        action eager : EvaluateNow;
        action call : CallWithValues;
        action defer : Defer;
        action demand : Demand;
        item naturals {
            out value;
            @FpNodePresentation {
                :>> label = "nats = 0 : 1 : 2 : …";
            }
        }
        item count {
            out value;
            @FpNodePresentation {
                :>> label = "5";
            }
        }
        action takeFive : Take;

        flow from expressions.value to eager.arguments;
        flow from eager._ to call.arguments;
        flow from expressions.value to defer.arguments;
        flow from defer._ to demand.thunks;
        flow from naturals.value to takeFive.stream;
        flow from count.value to takeFive.count;
    }

    view diagram : FpActivityView {
        doc /* Eager and lazy evaluation defer work differently */
        expose EvaluationStrategies;
        render fpActivityDiagram;
    }
}
