package ProfunctorMotivation {
    private import FpDiagram::*;

    action def Dimap {
        in  before {
            @FpNodePresentation {
                :>> typeLabel = "A' -> A";
            }
        }
        in  'after' {
            @FpNodePresentation {
                :>> typeLabel = "B -> B'";
            }
        }
        in  pab {
            @FpNodePresentation {
                :>> typeLabel = "P A B";
            }
        }
        out result {
            @FpNodePresentation {
                :>> typeLabel = "P A' B'";
            }
        }
    }

    action def AdaptBothEnds {
        item before {
            @FpNodePresentation {
                :>> label = "A' -> A";
                :>> role = "hof";
                :>> tooltip = "Pre-map converts the new input A' to the input A expected by P.";
            }
        }
        item 'after' {
            @FpNodePresentation {
                :>> label = "B -> B'";
                :>> role = "hof";
                :>> tooltip = "Post-map converts P's output B to the new output B'.";
            }
        }
        item pab {
            @FpNodePresentation {
                :>> label = "P A B";
                :>> role = "type";
            }
        }
        action dimap : Dimap {
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = "dimap adapts the input and output sides independently.";
            }
        }
        item result {
            @FpNodePresentation {
                :>> label = "P A' B'";
            }
        }

        flow from before to dimap;
        flow from 'after' to dimap;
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
