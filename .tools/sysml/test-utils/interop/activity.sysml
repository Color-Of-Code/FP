package PortableActivity {
    private import FpDiagram::*;

    action def Compute {
        action evaluate {
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = "Evaluate the example";
            }
        }
    }

    view diagram : FpActivityView {
        doc /* Portable activity */
        @FpViewPresentation {
            :>> direction = "LR";
        }
        expose Compute;
        render fpActivityDiagram;
    }
}
