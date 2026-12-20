package PropertyBasedTesting {
    private import FpDiagram::*;

    action def Generate {
        in property {
            @FpNodePresentation {
                :>> typeLabel = "property :: input ⟶ Bool";
            }
        }
        out _ {
            @FpNodePresentation {
                :>> typeLabel = "generated inputs";
                :>> label = "";
            }
        }
    }
    action def Check {
        in property {
            @FpNodePresentation {
                :>> typeLabel = "input ⟶ Bool";
            }
        }
        in inputs {
            @FpNodePresentation {
                :>> typeLabel = "generated inputs";
            }
        }
        out _ {
            @FpNodePresentation {
                :>> typeLabel = "pass or fail";
                :>> label = "";
            }
        }
    }
    action def Shrink {
        in failure {
            @FpNodePresentation {
                :>> typeLabel = "failing input";
            }
        }
        out _ {
            @FpNodePresentation {
                :>> typeLabel = "minimal counterexample";
                :>> label = "";
            }
        }
    }
    action def Report {
        in counterexample {
            @FpNodePresentation {
                :>> typeLabel = "minimal counterexample";
            }
        }
        out _ {
            @FpNodePresentation {
                :>> typeLabel = "counterexample and seed";
                :>> label = "";
            }
        }
    }

    action def PropertyWorkflow {
        item property {
            @FpNodePresentation {
                :>> label = "property: input ⟶ Bool";
                :>> role = "hof";
                :>> tooltip = "A universally stated law expressed as an executable predicate.";
            }
        }
        action generate : Generate;
        action check : Check;
        decide outcome;
        action shrink : Shrink;
        action report : Report;
        item passed {
            @FpNodePresentation {
                :>> label = "all generated cases pass";
            }
        }

        flow from property to generate;
        flow from generate to check;
        flow from property to check;
        flow from check to outcome;
        flow from outcome to passed : "all pass";
        flow from outcome to shrink : "a case fails";
        flow from shrink to report;
    }

    view diagram : FpActivityView {
        doc /* Property tests generate cases and shrink failures */
        expose PropertyWorkflow;
        render fpActivityDiagram;
    }
}
