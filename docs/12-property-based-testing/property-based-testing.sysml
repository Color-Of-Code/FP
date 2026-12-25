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
                :>> laneId = "property";
                :>> laneLabel = "Property";
                :>> laneMemberOrder = "0";
            }
        }
        action generate : Generate {
            @FpNodePresentation {
                :>> laneId = "run";
                :>> laneLabel = "Run";
                :>> laneMemberOrder = "0";
            }
        }
        action check : Check {
            @FpNodePresentation {
                :>> laneId = "run";
                :>> laneMemberOrder = "1";
            }
        }
        decide outcome {
            in value;
            out passedResult;
            out failedResult;
            out allPassed : ScalarValues::Boolean;
            @FpNodePresentation {
                :>> laneId = "run";
                :>> laneMemberOrder = "2";
            }
        }
        action shrink : Shrink {
            @FpNodePresentation {
                :>> laneId = "failure";
                :>> laneLabel = "On failure";
                :>> laneMemberOrder = "2";
            }
        }
        action report : Report {
            @FpNodePresentation {
                :>> laneId = "failure";
                :>> laneMemberOrder = "3";
            }
        }
        item passed {
            in value;
            @FpNodePresentation {
                :>> label = "all generated cases pass";
                :>> laneId = "run";
                :>> laneMemberOrder = "3";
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
        @FpViewPresentation { :>> alignLaneColumns = "true"; }
        doc /* Property tests generate cases and shrink failures */
        expose PropertyWorkflow;
        render fpActivityDiagram;
    }
}
