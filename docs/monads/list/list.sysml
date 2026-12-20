package ListOverview {
    private import FpDiagram::*;

    action def ListBind {
        in  values {
            @FpNodePresentation {
                :>> typeLabel = "List a";
            }
        }
        in  f {
            @FpNodePresentation {
                :>> typeLabel = "a ⟶ List b";
            }
        }
        out result {
            @FpNodePresentation {
                :>> typeLabel = "List b";
            }
        }
    }

    action def ListProcess {
        item values {
            @FpNodePresentation {
                :>> label = "List Int";
                :>> role = "value";
                :>> tooltip = "List [1, 2] — bind applies the function once to each element.";
            }
        }
        action 'bind' : ListBind {
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = "List bind is concatMap: apply f to every element, then flatten the produced lists.";
            }
        }
        item expand {
            @FpNodePresentation {
                :>> label = "Int ⟶ List Int";
                :>> role = "hof";
                :>> tooltip = "expand(x) = [x, x * 10]";
            }
        }
        item result {
            @FpNodePresentation {
                :>> label = "List Int";
                :>> role = "type";
                :>> tooltip = "List [1, 10, 2, 20] — all produced lists concatenated in input order.";
            }
        }

        flow from values to 'bind' : "List Int";
        flow from expand to 'bind' : "Int ⟶ List Int";
        flow from 'bind' to result : "List Int";
    }

    view diagram : FpActivityView {
        @FpViewPresentation {
            :>> name = "List bind";
            :>> direction = "LR";
        }
        doc /*List bind applies a function to each element and concatenates the results*/
        expose ListProcess;
        render fpActivityDiagram;
    }
}
