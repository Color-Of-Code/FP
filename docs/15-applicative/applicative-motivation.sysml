package ApplicativeMotivation {
    private import FpDiagram::*;

    action def ParseInt {
        out result {
            @FpNodePresentation {
                :>> typeLabel = "Maybe Int";
            }
        }
    }

    action def ManualCombine {
        in  x {
            @FpNodePresentation {
                :>> typeLabel = "Maybe Int";
            }
        }
        in  y {
            @FpNodePresentation {
                :>> typeLabel = "Maybe Int";
            }
        }
        out result {
            @FpNodePresentation {
                :>> typeLabel = "Maybe Int";
            }
        }
    }

    action def ApplyFirst {
        in  fn {
            @FpNodePresentation {
                :>> typeLabel = "Maybe (Int -> Int -> Int)";
            }
        }
        in  x {
            @FpNodePresentation {
                :>> typeLabel = "Maybe Int";
            }
        }
        out partial {
            @FpNodePresentation {
                :>> typeLabel = "Maybe (Int -> Int)";
            }
        }
    }

    action def ApplyNext {
        in  fn {
            @FpNodePresentation {
                :>> typeLabel = "Maybe (Int -> Int)";
            }
        }
        in  y {
            @FpNodePresentation {
                :>> typeLabel = "Maybe Int";
            }
        }
        out result {
            @FpNodePresentation {
                :>> typeLabel = "Maybe Int";
            }
        }
    }

    action def ApplicativeComparison {
        action parseX : ParseInt;
        action parseY : ParseInt;
        item parsedX {
            inout value;
            @FpNodePresentation {
                :>> label = "Maybe Int";
            }
        }
        item parsedY {
            inout value;
            @FpNodePresentation {
                :>> label = "Maybe Int";
            }
        }

        action manual : ManualCombine {
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = "Manual nested case analysis combines both independent parse results.";
            }
        }
        item manualResult {
            in value;
            @FpNodePresentation {
                :>> label = "Maybe Int";
            }
        }

        item wrappedPlus {
            out value;
            @FpNodePresentation {
                :>> label = "Maybe (Int -> Int -> Int)";
                :>> role = "hof";
                :>> tooltip = "The addition function lifted into Maybe.";
            }
        }
        action apFirst : ApplyFirst {
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = "<*> applies a wrapped function to a wrapped value.";
            }
        }
        item partial {
            inout value;
            @FpNodePresentation {
                :>> label = "Maybe (Int -> Int)";
            }
        }
        action apNext : ApplyNext;
        item applicativeResult {
            in value;
            @FpNodePresentation {
                :>> label = "Maybe Int";
            }
        }

        flow from parseX.result to parsedX.value;
        flow from parseY.result to parsedY.value;
        flow from parsedX.value to manual.x;
        flow from parsedY.value to manual.y;
        flow from manual.result to manualResult.value;
        flow from wrappedPlus.value to apFirst.fn;
        flow from parsedX.value to apFirst.x;
        flow from apFirst.partial to partial.value;
        flow from partial.value to apNext.fn;
        flow from parsedY.value to apNext.y;
        flow from apNext.result to applicativeResult.value;
    }

    view diagram : FpActivityView {
        @FpViewPresentation {
            :>> name = "applicative";
            :>> direction = "LR";
        }
        doc /*applicative motivation*/
        expose ApplicativeComparison;
        render fpActivityDiagram;
    }
}
