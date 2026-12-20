package Composition {
    private import FpDiagram::*;

    item def Int;

    action def Add1 {
        in value : Int;
        out _ : Int {
            @FpNodePresentation {
                :>> label = "";
            }
        }
    }
    action def Double {
        in value : Int;
        out _ : Int {
            @FpNodePresentation {
                :>> label = "";
            }
        }
    }

    action def ConcreteComposition {
        item three {
            out value;
            @FpNodePresentation {
                :>> label = "3";
                :>> role = "value";
            }
        }
        action add1 : Add1 {
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = "Add 1 to the input: 3 becomes 4.";
            }
        }
        item four {
            inout value;
            @FpNodePresentation {
                :>> label = "4";
                :>> role = "value";
                :>> tooltip = "The intermediate result from add1.";
            }
        }
        action double : Double {
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = "Double the intermediate value: 4 becomes 8.";
            }
        }
        item eight {
            in value;
            @FpNodePresentation {
                :>> label = "8";
                :>> role = "value";
            }
        }

        flow from three.value to add1.value;
        flow from add1._ to four.value;
        flow from four.value to double.value;
        flow from double._ to eight.value;
    }

    view diagram : FpActivityView {
        doc /* Applying add1 then double to 3 gives 8 */
        expose ConcreteComposition;
        render fpActivityDiagram;
    }
}
