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
            out value;
            @FpNodePresentation {
                :>> label = "property: input ⟶ Bool";
                :>> role = "hof";
                :>> tooltip = "A universally stated law expressed as an executable predicate.";
            }
        }
        action generate : Generate;
        action check : Check;
        decide outcome {
            in value;
            out passedResult;
            out failedResult;
            out allPassed : ScalarValues::Boolean;
        }
        action shrink : Shrink;
        action report : Report;
        item passed {
            in value;
            @FpNodePresentation {
                :>> label = "all generated cases pass";
            }
        }

        flow from property.value to generate.property;
        flow from generate._ to check.inputs;
        flow from property.value to check.property;
        flow from check._ to outcome.value;
        flow outcomeToPassed from outcome.passedResult to passed.value { @FpEdgePresentation { :>> label = "all pass"; } }
        first outcome if outcome.allPassed then outcomeToPassed;
        flow outcomeToShrink from outcome.failedResult to shrink.failure { @FpEdgePresentation { :>> label = "a case fails"; } }
        first outcome if not outcome.allPassed then outcomeToShrink;
        flow from shrink._ to report.counterexample;
    }

    view diagram : FpActivityView {
        doc /* Property tests generate cases and shrink failures */
        expose PropertyWorkflow;
        render fpActivityDiagram;
    }
}
