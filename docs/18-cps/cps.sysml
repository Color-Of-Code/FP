package CpsStructure {
    private import FpDiagram::*;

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
        item x : Int;
        action h : DirectStep;
        action g : DirectStep;
        action f : DirectStep;
        item directResult : Int;

        item next {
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
        item cpsResult : Result;

        flow from x to h;
        flow from h to g;
        flow from g to f;
        flow from f to directResult;
        flow from x to hCps;
        flow from next to hCps;
        flow from hCps to cpsResult;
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
