package ConcurrencyMotivation {
    private import FpDiagram::*;

    action def Locking {
        in  shared {
            @FpNodePresentation {
                :>> typeLabel = "Shared State";
            }
        }
        out outcome {
            @FpNodePresentation {
                :>> typeLabel = "Race or deadlock";
            }
        }
    }

    action def PureParallelism {
        in  values {
            @FpNodePresentation {
                :>> typeLabel = "Immutable Values";
            }
        }
        out results {
            @FpNodePresentation {
                :>> typeLabel = "Parallel Results";
            }
        }
    }

    action def Transaction {
        in  shared {
            @FpNodePresentation {
                :>> typeLabel = "Shared State";
            }
        }
        out result {
            @FpNodePresentation {
                :>> typeLabel = "Atomic Result";
            }
        }
    }

    action def ActorMessage {
        in  'message' {
            @FpNodePresentation {
                :>> typeLabel = "Immutable Message";
            }
        }
        out delivered {
            @FpNodePresentation {
                :>> typeLabel = "Isolated State";
            }
        }
    }

    action def ConcurrencyChoices {
        item shared {
            out value;
            @FpNodePresentation {
                :>> label = "Shared State";
            }
        }
        action locking : Locking {
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = "Locks require coordination and can be misused.";
            }
        }
        item unsafe {
            in value;
            @FpNodePresentation {
                :>> label = "Race or deadlock";
            }
        }

        item values {
            out value;
            @FpNodePresentation {
                :>> label = "Immutable Values";
            }
        }
        action 'parallel' : PureParallelism;
        item results {
            in value;
            @FpNodePresentation {
                :>> label = "Parallel Results";
            }
        }

        action transaction : Transaction;
        item atomic {
            in value;
            @FpNodePresentation {
                :>> label = "Atomic Result";
            }
        }

        item 'message' {
            out value;
            @FpNodePresentation {
                :>> label = "Immutable Message";
            }
        }
        action 'actor' : ActorMessage;
        item isolated {
            in value;
            @FpNodePresentation {
                :>> label = "Isolated State";
            }
        }

        flow from shared.value to locking.shared;
        flow from locking.outcome to unsafe.value;
        flow from values.value to 'parallel'.values;
        flow from 'parallel'.results to results.value;
        flow from shared.value to transaction.shared;
        flow from transaction.result to atomic.value;
        flow from 'message'.value to 'actor'.'message';
        flow from 'actor'.delivered to isolated.value;
    }

    view diagram : FpActivityView {
        @FpViewPresentation {
            :>> name = "concurrency";
            :>> direction = "LR";
        }
        doc /*concurrency motivation*/
        expose ConcurrencyChoices;
        render fpActivityDiagram;
    }
}
