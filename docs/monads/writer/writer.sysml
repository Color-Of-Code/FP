package WriterOverview {
    private import FpDiagram::*;

    action def WriterBind {
        in  wa {
            @FpNodePresentation {
                :>> typeLabel = "Writer w a";
            }
        }
        in  f {
            @FpNodePresentation {
                :>> typeLabel = "a ⟶ Writer w b";
            }
        }
        out wb {
            @FpNodePresentation {
                :>> typeLabel = "Writer w b";
            }
        }
    }

    action def WriterProcess {
        item input {
            @FpNodePresentation {
                :>> label = "Writer [String] Int";
                :>> role = "value";
                :>> tooltip = "(3, []) — the starting result and empty log.";
            }
        }
        action bind1 : WriterBind {
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = "Apply doubleWithLog, then append its log fragment to the existing log.";
            }
        }
        item doubleWithLog {
            @FpNodePresentation {
                :>> label = "Int ⟶ Writer [String] Int";
                :>> role = "hof";
                :>> tooltip = "doubleWithLog : Int ⟶ Writer [String] Int; for 3 it yields (6, [\"doubled 3\"]).";
            }
        }
        action bind2 : WriterBind {
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = "Apply addOneWithLog and append this step's log after the first step's log.";
            }
        }
        item addOneWithLog {
            @FpNodePresentation {
                :>> label = "Int ⟶ Writer [String] Int";
                :>> role = "hof";
                :>> tooltip = "addOneWithLog : Int ⟶ Writer [String] Int; for 6 it yields (7, [\"added 1 to 6\"]).";
            }
        }
        item result {
            @FpNodePresentation {
                :>> label = "Writer [String] Int";
                :>> role = "type";
                :>> tooltip = "(7, [\"doubled 3\", \"added 1 to 6\"]) — result plus logs accumulated in order.";
            }
        }

        flow from input to bind1 : "Writer [String] Int";
        flow from doubleWithLog to bind1 : "Int ⟶ Writer [String] Int";
        flow from bind1 to bind2 : "Writer [String] Int";
        flow from addOneWithLog to bind2 : "Int ⟶ Writer [String] Int";
        flow from bind2 to result : "Writer [String] Int";
        succession bind1 then bind2;
    }

    view diagram : FpActivityView {
        @FpViewPresentation {
            :>> name = "Writer bind";
            :>> direction = "LR";
        }
        doc /*Writer bind combines each step's log with the result in order*/
        expose WriterProcess;
        render fpActivityDiagram;
    }
}
