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
            @FpNodePresentation {
                :>> label = "Maybe Int";
            }
        }
        item parsedY {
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
            @FpNodePresentation {
                :>> label = "Maybe Int";
            }
        }

        item wrappedPlus {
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
            @FpNodePresentation {
                :>> label = "Maybe (Int -> Int)";
            }
        }
        action apNext : ApplyNext;
        item applicativeResult {
            @FpNodePresentation {
                :>> label = "Maybe Int";
            }
        }

        flow from parseX to parsedX;
        flow from parseY to parsedY;
        flow from parsedX to manual;
        flow from parsedY to manual;
        flow from manual to manualResult;
        flow from wrappedPlus to apFirst;
        flow from parsedX to apFirst;
        flow from apFirst to partial;
        flow from partial to apNext;
        flow from parsedY to apNext;
        flow from apNext to applicativeResult;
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
