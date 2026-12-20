package ProfunctorMotivation {
    private import FpDiagram::*;

    action def Dimap {
        in  before : "A' -> A";
        in  after : "B -> B'";
        in  pab : "P A B";
        out result : "P A' B'";
    }

    action def AdaptBothEnds {
        item before : "A' -> A" {
            @FpNodePresentation {
                :>> role = "hof";
                :>> tooltip = "Pre-map converts the new input A' to the input A expected by P.";
            }
        }
        item after : "B -> B'" {
            @FpNodePresentation {
                :>> role = "hof";
                :>> tooltip = "Post-map converts P's output B to the new output B'.";
            }
        }
        item pab : "P A B" {
            @FpNodePresentation {
                :>> role = "type";
            }
        }
        action dimap : Dimap {
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = "dimap adapts the input and output sides independently.";
            }
        }
        item result : "P A' B'";

        flow from before to dimap;
        flow from after to dimap;
        flow from pab to dimap;
        flow from dimap to result;
    }

    view diagram : FpActivityView {
        @FpViewPresentation {
            :>> name = "dimap";
            :>> direction = "LR";
        }
        doc /*profunctor motivation*/
        expose AdaptBothEnds;
        render fpActivityDiagram;
    }
}
