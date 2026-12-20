package CodataMotivation {
    private import FpDiagram::*;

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
        item value : Int;
        action tail : ObserveTail;
        item rest {
            @FpNodePresentation {
                :>> label = "Stream Int";
            }
        }

        flow from seed to ana;
        flow from ana to stream;
        flow from stream to head;
        flow from head to value;
        flow from stream to tail;
        flow from tail to rest;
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
