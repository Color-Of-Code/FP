package CpsStructure {
    private import FpDiagram::*;

    item def Int;
    item def Result;

    action def DirectStep {
        in  value : Int;
        out result : Int;
    }

    action def CpsStep {
        in  value : Int;
        in  next {
            @FpNodePresentation {
                :>> typeLabel = "Int -> Result";
            }
        }
        out result : Result;
    }

    action def CpsProcess {
        item x : Int { out value : Int; }
        action h : DirectStep;
        action g : DirectStep;
        action f : DirectStep;
        item directResult : Int { in value : Int; }

        item next {
            out value;
            @FpNodePresentation {
                :>> label = "Int -> Result";
                :>> role = "hof";
                :>> tooltip = "The continuation says what to do with h's result; here it represents the rest of the computation.";
            }
        }
        action hCps : CpsStep {
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = "In CPS the function calls its continuation instead of returning an intermediate value.";
            }
        }
        item cpsResult : Result { in value : Result; }

        flow from x.value to h.value;
        flow from h.result to g.value;
        flow from g.result to f.value;
        flow from f.result to directResult.value;
        flow from x.value to hCps.value;
        flow from next.value to hCps.next;
        flow from hCps.result to cpsResult.value;
    }

    view diagram : FpActivityView {
        @FpViewPresentation {
            :>> name = "CPS";
            :>> direction = "LR";
        }
        doc /*CPS structure*/
        expose CpsProcess;
        render fpActivityDiagram;
    }
}
