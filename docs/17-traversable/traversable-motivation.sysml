package TraversableMotivation {
    private import FpDiagram::*;

    action def ManualTraverse {
        in  xs {
            @FpNodePresentation {
                :>> typeLabel = "List Int";
            }
        }
        in  validate {
            @FpNodePresentation {
                :>> typeLabel = "Int -> Maybe Int";
            }
        }
        out result {
            @FpNodePresentation {
                :>> typeLabel = "Maybe (List Int)";
            }
        }
    }

    action def Traverse {
        in  xs {
            @FpNodePresentation {
                :>> typeLabel = "List Int";
            }
        }
        in  validate {
            @FpNodePresentation {
                :>> typeLabel = "Int -> Maybe Int";
            }
        }
        out result {
            @FpNodePresentation {
                :>> typeLabel = "Maybe (List Int)";
            }
        }
    }

    action def ValidationComparison {
        item xs {
            out value;
            @FpNodePresentation {
                :>> label = "List Int";
                :>> role = "type";
            }
        }
        item validate {
            out value;
            @FpNodePresentation {
                :>> label = "Int -> Maybe Int";
                :>> role = "hof";
                :>> tooltip = "A validation that may fail for each element.";
            }
        }

        action manual : ManualTraverse {
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = "The manual loop checks each result and reconstructs the list.";
            }
        }
        item manualResult {
            in value;
            @FpNodePresentation {
                :>> label = "Maybe (List Int)";
            }
        }

        action traverse : Traverse {
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = "traverse performs the same walk and combines the Maybe effects.";
            }
        }
        item traversedResult {
            in value;
            @FpNodePresentation {
                :>> label = "Maybe (List Int)";
            }
        }

        flow from xs.value to manual.xs;
        flow from validate.value to manual.validate;
        flow from manual.result to manualResult.value;
        flow from xs.value to traverse.xs;
        flow from validate.value to traverse.validate;
        flow from traverse.result to traversedResult.value;
    }

    view diagram : FpActivityView {
        @FpViewPresentation {
            :>> name = "traverse";
            :>> direction = "LR";
        }
        doc /*traversable motivation*/
        expose ValidationComparison;
        render fpActivityDiagram;
    }
}
