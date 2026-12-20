package Composition {
    private import FpDiagram::*;

    action def Add1 {
        in value : Int;
        out _ : Int;
    }
    action def Double {
        in value : Int;
        out _ : Int;
    }

    action def ConcreteComposition {
        item three : "3" {
            @FpNodePresentation {
                :>> role = "value";
            }
        }
        action add1 : Add1 {
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = "Add 1 to the input: 3 becomes 4.";
            }
        }
        item four : "4" {
            @FpNodePresentation {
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
        item eight : "8" {
            @FpNodePresentation {
                :>> role = "value";
            }
        }

        flow from three to add1;
        flow from add1 to four;
        flow from four to double;
        flow from double to eight;
    }

    view diagram : FpActivityView {
        doc /* Applying add1 then double to 3 gives 8 */
        expose ConcreteComposition;
        render fpActivityDiagram;
    }
}
