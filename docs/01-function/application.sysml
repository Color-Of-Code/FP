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
        attribute argument : Integer = 3 { out value : Integer = argument; }
        action double : Double {
            @FpNodePresentation {
                :>> role = "function";
            }
        }
        item sum {
            inout value;
            @FpNodePresentation {
                :>> label = "3 + 3";
            }
        }
        attribute result : Integer = 6 { in value : Integer; }

        flow from argument.value to double.inputValue;
        flow from double.outputValue to sum.value;
        flow from sum.value to result.value { @FpEdgePresentation { :>> label = "evaluate"; } }
    }

    view diagram : FpActivityView {
        doc /* Applying double to 3 gives 6 */
        expose Calculation;
        render fpActivityDiagram;
    }
}
