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
            @FpNodePresentation {
                :>> label = "List Int";
                :>> role = "type";
            }
        }
        item validate {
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
            @FpNodePresentation {
                :>> label = "Maybe (List Int)";
            }
        }

        flow from xs to manual;
        flow from validate to manual;
        flow from manual to manualResult;
        flow from xs to traverse;
        flow from validate to traverse;
        flow from traverse to traversedResult;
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
