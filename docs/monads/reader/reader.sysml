package ReaderOverview {
    private import FpDiagram::*;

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
            @FpNodePresentation {
                :>> label = "Reader Config String";
                :>> role = "function";
                :>> tooltip = "A suspended Reader computation: a function from Config to String.";
            }
        }
        item env : Config {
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
            @FpNodePresentation {
                :>> role = "value";
                :>> tooltip = "The result produced by applying the Reader computation to this environment.";
            }
        }

        flow from reader to runReader : "Reader Config String";
        flow from env to runReader : Config;
        flow from runReader to result : String;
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
