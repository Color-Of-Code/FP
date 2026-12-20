package CodataMotivation {
    private import FpDiagram::*;

    item def Int;

    action def UnfoldStream {
        in  seed : Int;
        out stream {
            @FpNodePresentation {
                :>> typeLabel = "Stream Int";
            }
        }
    }

    action def ObserveHead {
        in  stream {
            @FpNodePresentation {
                :>> typeLabel = "Stream Int";
            }
        }
        out head : Int;
    }

    action def ObserveTail {
        in  stream {
            @FpNodePresentation {
                :>> typeLabel = "Stream Int";
            }
        }
        out tail {
            @FpNodePresentation {
                :>> typeLabel = "Stream Int";
            }
        }
    }

    action def StreamObservations {
        item seed : Int {
            out value : Int;
            @FpNodePresentation {
                :>> role = "value";
                :>> tooltip = "A seed determines the next observable piece of the stream.";
            }
        }
        action ana : UnfoldStream {
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = "The anamorphism produces one stream layer and a new seed on demand.";
            }
        }
        item stream {
            inout value;
            @FpNodePresentation {
                :>> label = "Stream Int";
            }
        }

        action head : ObserveHead {
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = "Each observation reveals a finite piece; the stream need not terminate.";
            }
        }
        item value : Int { in value : Int; }
        action tail : ObserveTail;
        item rest {
            in value;
            @FpNodePresentation {
                :>> label = "Stream Int";
            }
        }

        flow from seed.value to ana.seed;
        flow from ana.stream to stream.value;
        flow from stream.value to head.stream;
        flow from head.head to value.value;
        flow from stream.value to tail.stream;
        flow from tail.tail to rest.value;
    }

    view diagram : FpActivityView {
        @FpViewPresentation {
            :>> name = "coinduction";
            :>> direction = "LR";
        }
        doc /*codata motivation*/
        expose StreamObservations;
        render fpActivityDiagram;
    }
}
