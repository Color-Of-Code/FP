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
            @FpNodePresentation {
                :>> label = "Race or deadlock";
            }
        }

        item values {
            @FpNodePresentation {
                :>> label = "Immutable Values";
            }
        }
        action 'parallel' : PureParallelism;
        item results {
            @FpNodePresentation {
                :>> label = "Parallel Results";
            }
        }

        action transaction : Transaction;
        item atomic {
            @FpNodePresentation {
                :>> label = "Atomic Result";
            }
        }

        item 'message' {
            @FpNodePresentation {
                :>> label = "Immutable Message";
            }
        }
        action 'actor' : ActorMessage;
        item isolated {
            @FpNodePresentation {
                :>> label = "Isolated State";
            }
        }

        flow from shared to locking;
        flow from locking to unsafe;
        flow from values to 'parallel';
        flow from 'parallel' to results;
        flow from shared to transaction;
        flow from transaction to atomic;
        flow from 'message' to 'actor';
        flow from 'actor' to isolated;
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
