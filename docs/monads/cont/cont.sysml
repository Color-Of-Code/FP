package ContOverview {
    private import FpDiagram::*;

    item def r;

    action def RunCont {
        in  computation {
            @FpNodePresentation {
                :>> typeLabel = "Cont r a";
            }
        }
        in  k {
            @FpNodePresentation {
                :>> typeLabel = "a ⟶ r";
            }
        }
        out result      : r;
    }

    action def ContProcess {
        item computation {
            out value;
            @FpNodePresentation {
                :>> label = "Cont r a";
                :>> role = "type";
                :>> tooltip = "Cont r a = (a ⟶ r) ⟶ r — a computation waiting for a continuation.";
            }
        }
        item k {
            out value;
            @FpNodePresentation {
                :>> label = "a ⟶ r";
                :>> role = "hof";
                :>> tooltip = "k : a ⟶ r — the rest of the computation, supplied by the caller.";
            }
        }
        action runCont : RunCont {
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = "Run the suspended Cont computation by supplying its continuation.";
            }
        }
        item result : r {
            in value : r;
            @FpNodePresentation {
                :>> role = "value";
                :>> tooltip = "The final result produced when the computation calls k with its value.";
            }
        }

        flow from computation.value to runCont.computation { @FpEdgePresentation { :>> label = "Cont r a"; } }
        flow from k.value to runCont.k { @FpEdgePresentation { :>> label = "a ⟶ r"; } }
        flow from runCont.result to result.value { @FpEdgePresentation { :>> label = "r"; } }
    }

    view diagram : FpActivityView {
        @FpViewPresentation {
            :>> name = "Cont";
            :>> direction = "LR";
        }
        doc /*A Cont computation waits for its continuation to produce the final result*/
        expose ContProcess;
        render fpActivityDiagram;
    }
}
