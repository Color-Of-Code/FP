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
            out value;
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
            out value;
            @FpNodePresentation {
                :>> label = "Int ⟶ List Int";
                :>> role = "hof";
                :>> tooltip = "expand(x) = [x, x * 10]";
            }
        }
        item result {
            in value;
            @FpNodePresentation {
                :>> label = "List Int";
                :>> role = "type";
                :>> tooltip = "List [1, 10, 2, 20] — all produced lists concatenated in input order.";
            }
        }

        flow from values.value to 'bind'.values { @FpEdgePresentation { :>> label = "List Int"; } }
        flow from expand.value to 'bind'.f { @FpEdgePresentation { :>> label = "Int ⟶ List Int"; } }
        flow from 'bind'.result to result.value { @FpEdgePresentation { :>> label = "List Int"; } }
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
