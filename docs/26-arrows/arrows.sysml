package ArrowOperations {
    private import FpDiagram::*;

    action def Arr {
        in  f : "B -> C";
        out arrow : "A B C";
    }

    action def First {
        in  arrow : "A B C";
        out paired : "A (B,D) (C,D)";
    }

    action def Compose {
        in  left : "A B C";
        in  right : "A C D";
        out result : "A B D";
    }

    action def ArrowInterface {
        item f : "B -> C" {
            @FpNodePresentation {
                :>> role = "hof";
                :>> tooltip = "A pure function is embedded into the arrow abstraction.";
            }
        }
        action arr : Arr {
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = "arr embeds an ordinary function as an arrow.";
            }
        }
        item arrow : "A B C";

        action first : First {
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = "first applies the arrow to one component and passes the other through unchanged.";
            }
        }
        item paired : "A (B,D) (C,D)";

        item next : "A C D" {
            @FpNodePresentation {
                :>> role = "hof";
                :>> tooltip = "The next arrow consumes the previous arrow's output type.";
            }
        }
        action compose : Compose {
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = ">>> composes arrows sequentially.";
            }
        }
        item composed : "A B D";

        flow from f to arr;
        flow from arr to arrow;
        flow from arrow to first;
        flow from first to paired;
        flow from arrow to compose;
        flow from next to compose;
        flow from compose to composed;
    }

    view diagram : FpActivityView {
        @FpViewPresentation {
            :>> name = "Arrow";
            :>> direction = "LR";
        }
        doc /*arrows*/
        expose ArrowInterface;
        render fpActivityDiagram;
    }
}
