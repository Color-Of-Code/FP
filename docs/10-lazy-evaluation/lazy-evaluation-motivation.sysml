package LazyEvaluationMotivation {
    private import FpDiagram::*;

    action def MaterializeFilter {
        in values {
            @FpNodePresentation {
                :>> typeLabel = "N records";
            }
        }
        out _ {
            @FpNodePresentation {
                :>> typeLabel = "materialized filtered list";
                :>> label = "";
            }
        }
    }
    action def MaterializeMap {
        in values {
            @FpNodePresentation {
                :>> typeLabel = "filtered list";
            }
        }
        out _ {
            @FpNodePresentation {
                :>> typeLabel = "materialized mapped list";
                :>> label = "";
            }
        }
    }
    action def EagerTake {
        in values {
            @FpNodePresentation {
                :>> typeLabel = "mapped list";
            }
        }
        out _ {
            @FpNodePresentation {
                :>> typeLabel = "first 10 (after processing all N)";
                :>> label = "";
            }
        }
    }
    action def LazyFilter {
        in values {
            @FpNodePresentation {
                :>> typeLabel = "source";
            }
        }
        out _ {
            @FpNodePresentation {
                :>> typeLabel = "filtered values on demand";
                :>> label = "";
            }
        }
    }
    action def LazyMap {
        in values {
            @FpNodePresentation {
                :>> typeLabel = "filtered values";
            }
        }
        out _ {
            @FpNodePresentation {
                :>> typeLabel = "mapped values on demand";
                :>> label = "";
            }
        }
    }
    action def LazyTake {
        in values {
            @FpNodePresentation {
                :>> typeLabel = "mapped values";
            }
        }
        out _ {
            @FpNodePresentation {
                :>> typeLabel = "10 results; stop pulling";
                :>> label = "";
            }
        }
    }

    action def SequenceProcessing {
        item eagerSource {
            out value;
            @FpNodePresentation {
                :>> label = "load N records";
            }
        }
        action eagerFilter : MaterializeFilter;
        action eagerMap : MaterializeMap;
        action eagerTake : EagerTake;
        item lazySource {
            out value;
            @FpNodePresentation {
                :>> label = "source (possibly infinite)";
            }
        }
        action 'filter' : LazyFilter;
        action map : LazyMap;
        action take : LazyTake;

        flow from eagerSource.value to eagerFilter.values;
        flow from eagerFilter._ to eagerMap.values;
        flow from eagerMap._ to eagerTake.values;
        flow from lazySource.value to 'filter'.values;
        flow from 'filter'._ to map.values;
        flow from map._ to take.values;
    }

    view diagram : FpActivityView {
        doc /* Lazy pipelines stop when enough results are demanded */
        expose SequenceProcessing;
        render fpActivityDiagram;
    }
}
