package ArrowOperations {
    private import FpDiagram::*;

    action def Arr {
        in  f {
            @FpNodePresentation {
                :>> typeLabel = "B -> C";
            }
        }
        out arrow {
            @FpNodePresentation {
                :>> typeLabel = "A B C";
            }
        }
    }

    action def First {
        in  arrow {
            @FpNodePresentation {
                :>> typeLabel = "A B C";
            }
        }
        out paired {
            @FpNodePresentation {
                :>> typeLabel = "A (B,D) (C,D)";
            }
        }
    }

    action def Compose {
        in  left {
            @FpNodePresentation {
                :>> typeLabel = "A B C";
            }
        }
        in  right {
            @FpNodePresentation {
                :>> typeLabel = "A C D";
            }
        }
        out result {
            @FpNodePresentation {
                :>> typeLabel = "A B D";
            }
        }
    }

    action def ArrowInterface {
        item f {
            @FpNodePresentation {
                :>> label = "B -> C";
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
        item arrow {
            @FpNodePresentation {
                :>> label = "A B C";
            }
        }

        action 'first' : First {
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = "first applies the arrow to one component and passes the other through unchanged.";
            }
        }
        item paired {
            @FpNodePresentation {
                :>> label = "A (B,D) (C,D)";
            }
        }

        item next {
            @FpNodePresentation {
                :>> label = "A C D";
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
        item composed {
            @FpNodePresentation {
                :>> label = "A B D";
            }
        }

        flow from f to arr;
        flow from arr to arrow;
        flow from arrow to 'first';
        flow from 'first' to paired;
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
