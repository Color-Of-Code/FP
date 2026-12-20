package ReaderOverview {
    private import FpDiagram::*;

    item def Config;
    item def String;
    item def a;
    item def r;

    action def RunReader {
        in  reader {
            @FpNodePresentation {
                :>> typeLabel = "Reader r a";
            }
        }
        in  env    : r;
        out result : a;
    }

    action def ReaderProcess {
        item reader {
            out value;
            @FpNodePresentation {
                :>> label = "Reader Config String";
                :>> role = "function";
                :>> tooltip = "A suspended Reader computation: a function from Config to String.";
            }
        }
        item env : Config {
            out value : Config;
            @FpNodePresentation {
                :>> role = "value";
                :>> tooltip = "The shared environment supplied when the Reader computation runs.";
            }
        }
        action runReader : RunReader {
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = "Supply the environment to the Reader function; it is not stored or modified by the computation.";
            }
        }
        item result : String {
            in value : String;
            @FpNodePresentation {
                :>> role = "value";
                :>> tooltip = "The result produced by applying the Reader computation to this environment.";
            }
        }

        flow from reader.value to runReader.reader { @FpEdgePresentation { :>> label = "Reader Config String"; } }
        flow from env.value to runReader.env { @FpEdgePresentation { :>> label = "Config"; } }
        flow from runReader.result to result.value { @FpEdgePresentation { :>> label = "String"; } }
    }

    view diagram : FpActivityView {
        @FpViewPresentation {
            :>> name = "Reader";
            :>> direction = "LR";
        }
        doc /*Reader runs a computation with an environment to produce a value*/
        expose ReaderProcess;
        render fpActivityDiagram;
    }
}
