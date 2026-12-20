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
            out value;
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
            inout value;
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
            in value;
            @FpNodePresentation {
                :>> label = "A (B,D) (C,D)";
            }
        }

        item next {
            out value;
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
            in value;
            @FpNodePresentation {
                :>> label = "A B D";
            }
        }

        flow from f.value to arr.f;
        flow from arr.arrow to arrow.value;
        flow from arrow.value to 'first'.arrow;
        flow from 'first'.paired to paired.value;
        flow from arrow.value to compose.left;
        flow from next.value to compose.right;
        flow from compose.result to composed.value;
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
