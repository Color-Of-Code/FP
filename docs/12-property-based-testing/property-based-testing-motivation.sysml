package PropertyBasedTestingMotivation {
    private import FpDiagram::*;

    action def RunExamples {
        in cases {
            @FpNodePresentation {
                :>> typeLabel = "hand-picked inputs";
            }
        }
        out _ {
            @FpNodePresentation {
                :>> typeLabel = "only those cases checked";
                :>> label = "";
            }
        }
    }
    action def GenerateMany {
        in property {
            @FpNodePresentation {
                :>> typeLabel = "invariant";
            }
        }
        out _ {
            @FpNodePresentation {
                :>> typeLabel = "hundreds of generated inputs";
                :>> label = "";
            }
        }
    }
    action def CheckProperty {
        in inputs {
            @FpNodePresentation {
                :>> typeLabel = "generated inputs";
            }
        }
        in property {
            @FpNodePresentation {
                :>> typeLabel = "invariant";
            }
        }
        out _ {
            @FpNodePresentation {
                :>> typeLabel = "law holds or counterexample found";
                :>> label = "";
            }
        }
    }
    action def Minimize {
        in failure {
            @FpNodePresentation {
                :>> typeLabel = "failing case";
            }
        }
        out _ {
            @FpNodePresentation {
                :>> typeLabel = "small reproducible counterexample";
                :>> label = "";
            }
        }
    }

    action def Comparison {
        item selected {
            out value;
            @FpNodePresentation {
                :>> label = "test(0), test(1), test(-1), …";
                :>> laneId = "examples";
                :>> laneLabel = "Example tests";
                :>> laneMemberOrder = "0";
            }
        }
        action examples : RunExamples {
            @FpNodePresentation {
                :>> laneId = "examples";
                :>> laneMemberOrder = "1";
            }
        }
        item invariant {
            out value;
            @FpNodePresentation {
                :>> label = "property holds for all inputs";
                :>> laneId = "property";
                :>> laneLabel = "Property";
                :>> laneMemberOrder = "1";
            }
        }
        action generate : GenerateMany {
            @FpNodePresentation {
                :>> laneId = "generated";
                :>> laneLabel = "Property tests";
                :>> laneMemberOrder = "1";
            }
        }
        action check : CheckProperty {
            @FpNodePresentation {
                :>> laneId = "generated";
                :>> laneMemberOrder = "2";
            }
        }
        action shrink : Minimize {
            @FpNodePresentation {
                :>> laneId = "generated";
                :>> laneMemberOrder = "3";
            }
        }

        flow from selected.value to examples.cases;
        flow from invariant.value to generate.property;
        flow from generate._ to check.inputs;
        flow from invariant.value to check.property;
        flow from check._ to shrink.failure { @FpEdgePresentation { :>> label = "on failure"; } }
    }

    view diagram : FpActivityView {
        @FpViewPresentation { :>> alignLaneColumns = "true"; }
        doc /* Generated properties cover more cases than hand-picked tests */
        expose Comparison;
        render fpActivityDiagram;
    }
}
