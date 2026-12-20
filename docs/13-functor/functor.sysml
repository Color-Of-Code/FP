package Functor {
    private import FpDiagram::*;

    action def MapList {
        in function {
            @FpNodePresentation {
                :>> typeLabel = "Int ⟶ Int";
            }
        }
        in values {
            @FpNodePresentation {
                :>> typeLabel = "List Int";
            }
        }
        out _ {
            @FpNodePresentation {
                :>> typeLabel = "List Int";
                :>> label = "";
            }
        }
    }

    action def Mapping {
        item double {
            @FpNodePresentation {
                :>> label = "double :: Int ⟶ Int";
                :>> role = "hof";
                :>> tooltip = "An ordinary function is supplied to fmap.";
            }
        }
        item values {
            @FpNodePresentation {
                :>> label = "[1, 2, 3]";
            }
        }
        action fmap : MapList {
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = "fmap applies the function to elements while preserving list shape.";
            }
        }
        item result {
            @FpNodePresentation {
                :>> label = "[2, 4, 6]";
            }
        }

        flow from double to fmap;
        flow from values to fmap;
        flow from fmap to result;
    }

    view diagram : FpActivityView {
        doc /* Mapping a function inside a list preserves its shape */
        expose Mapping;
        render fpActivityDiagram;
    }
}
