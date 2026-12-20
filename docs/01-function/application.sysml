package FunctionApplication {
    private import FpDiagram::*;

    action def Double {
        in _ : Integer;
        out _ : Integer;
    }

    action def Calculation {
        item argument : "3";
        action double : Double {
            @FpNodePresentation {
                :>> role = "function";
            }
        }
        item sum : "3 + 3";
        item result : "6";

        flow from argument to double;
        flow from double to sum;
        flow from sum to result : "evaluate";
    }

    view diagram : FpActivityView {
        doc /* Applying double to 3 gives 6 */
        expose Calculation;
        render fpActivityDiagram;
    }
}
