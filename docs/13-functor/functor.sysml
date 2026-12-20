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
            out value;
            @FpNodePresentation {
                :>> label = "double :: Int ⟶ Int";
                :>> role = "hof";
                :>> tooltip = "An ordinary function is supplied to fmap.";
            }
        }
        item values {
            out value;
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
            in value;
            @FpNodePresentation {
                :>> label = "[2, 4, 6]";
            }
        }

        flow from double.value to fmap.function;
        flow from values.value to fmap.values;
        flow from fmap._ to result.value;
    }

    view diagram : FpActivityView {
        doc /* Mapping a function inside a list preserves its shape */
        expose Mapping;
        render fpActivityDiagram;
    }
}
