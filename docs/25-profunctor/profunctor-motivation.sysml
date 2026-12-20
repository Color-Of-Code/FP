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
            out value;
            @FpNodePresentation {
                :>> label = "A' -> A";
                :>> role = "hof";
                :>> tooltip = "Pre-map converts the new input A' to the input A expected by P.";
            }
        }
        item 'after' {
            out value;
            @FpNodePresentation {
                :>> label = "B -> B'";
                :>> role = "hof";
                :>> tooltip = "Post-map converts P's output B to the new output B'.";
            }
        }
        item pab {
            out value;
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
            in value;
            @FpNodePresentation {
                :>> label = "P A' B'";
            }
        }

        flow from before.value to dimap.before;
        flow from 'after'.value to dimap.'after';
        flow from pab.value to dimap.pab;
        flow from dimap.result to result.value;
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
