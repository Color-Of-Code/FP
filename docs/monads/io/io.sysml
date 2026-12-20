package IOOverview {
    private import FpDiagram::*;

    action def IOBind {
        in  ia {
            @FpNodePresentation {
                :>> typeLabel = "IO a";
            }
        }
        in  f {
            @FpNodePresentation {
                :>> typeLabel = "a ⟶ IO b";
            }
        }
        out ib {
            @FpNodePresentation {
                :>> typeLabel = "IO b";
            }
        }
    }

    action def IOProcess {
        item readLine {
            out value;
            @FpNodePresentation {
                :>> label = "IO String";
                :>> role = "type";
                :>> tooltip = "getLine : IO String — a description of reading a line, not an already-read string.";
            }
        }
        action bind1 : IOBind {
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = "Sequence the read action, then construct the next IO action from its result.";
            }
        }
        item greet {
            out value;
            @FpNodePresentation {
                :>> label = "String ⟶ IO Unit";
                :>> role = "hof";
                :>> tooltip = "greet : String ⟶ IO Unit — constructs an output action using the name.";
            }
        }
        action bind2 : IOBind {
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = "Sequence the greeting action with the confirmation action.";
            }
        }
        item confirm {
            out value;
            @FpNodePresentation {
                :>> label = "Unit ⟶ IO Unit";
                :>> role = "hof";
                :>> tooltip = "confirm : Unit ⟶ IO Unit — constructs the final output action.";
            }
        }
        item program {
            in value;
            @FpNodePresentation {
                :>> label = "IO Unit";
                :>> role = "type";
                :>> tooltip = "The complete description of the sequenced effects; running it performs them in order.";
            }
        }

        flow from readLine.value to bind1.ia { @FpEdgePresentation { :>> label = "IO String"; } }
        flow from greet.value to bind1.f { @FpEdgePresentation { :>> label = "String ⟶ IO Unit"; } }
        flow from bind1.ib to bind2.ia { @FpEdgePresentation { :>> label = "IO Unit"; } }
        flow from confirm.value to bind2.f { @FpEdgePresentation { :>> label = "Unit ⟶ IO Unit"; } }
        flow from bind2.ib to program.value { @FpEdgePresentation { :>> label = "IO Unit"; } }
        first bind1 then bind2;
    }

    view diagram : FpActivityView {
        @FpViewPresentation {
            :>> name = "IO";
            :>> direction = "LR";
        }
        doc /*IO computations describe effects and bind sequences them explicitly*/
        expose IOProcess;
        render fpActivityDiagram;
    }
}
