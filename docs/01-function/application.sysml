package FunctionApplication {
    private import FpDiagram::*;
    private import ScalarValues::Integer;

    action def Double {
        in inputValue : Integer {
            @FpNodePresentation {
                :>> label = "";
            }
        }
        out outputValue : Integer {
            @FpNodePresentation {
                :>> label = "";
            }
        }
    }

    action def Calculation {
        attribute argument : Integer = 3;
        action double : Double {
            @FpNodePresentation {
                :>> role = "function";
            }
        }
        item sum {
            @FpNodePresentation {
                :>> label = "3 + 3";
            }
        }
        attribute result : Integer = 6;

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
