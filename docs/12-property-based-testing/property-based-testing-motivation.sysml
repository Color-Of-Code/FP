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
            @FpNodePresentation {
                :>> label = "test(0), test(1), test(-1), …";
            }
        }
        action examples : RunExamples;
        item invariant {
            @FpNodePresentation {
                :>> label = "property holds for all inputs";
            }
        }
        action generate : GenerateMany;
        action check : CheckProperty;
        action shrink : Minimize;

        flow from selected to examples;
        flow from invariant to generate;
        flow from generate to check;
        flow from invariant to check;
        flow from check to shrink : "on failure";
    }

    view diagram : FpActivityView {
        doc /* Generated properties cover more cases than hand-picked tests */
        expose Comparison;
        render fpActivityDiagram;
    }
}
