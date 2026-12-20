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
            out value;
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
            out value;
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
            out value;
            @FpNodePresentation {
                :>> label = "Int ⟶ Writer [String] Int";
                :>> role = "hof";
                :>> tooltip = "addOneWithLog : Int ⟶ Writer [String] Int; for 6 it yields (7, [\"added 1 to 6\"]).";
            }
        }
        item result {
            in value;
            @FpNodePresentation {
                :>> label = "Writer [String] Int";
                :>> role = "type";
                :>> tooltip = "(7, [\"doubled 3\", \"added 1 to 6\"]) — result plus logs accumulated in order.";
            }
        }

        flow from input.value to bind1.wa { @FpEdgePresentation { :>> label = "Writer [String] Int"; } }
        flow from doubleWithLog.value to bind1.f { @FpEdgePresentation { :>> label = "Int ⟶ Writer [String] Int"; } }
        flow from bind1.wb to bind2.wa { @FpEdgePresentation { :>> label = "Writer [String] Int"; } }
        flow from addOneWithLog.value to bind2.f { @FpEdgePresentation { :>> label = "Int ⟶ Writer [String] Int"; } }
        flow from bind2.wb to result.value { @FpEdgePresentation { :>> label = "Writer [String] Int"; } }
        first bind1 then bind2;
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
