package AdtMotivation {
    private import FpDiagram::*;

    action def SafeDivide {
        in numerator {
            @FpNodePresentation {
                :>> typeLabel = "Int";
            }
        }
        in denominator {
            @FpNodePresentation {
                :>> typeLabel = "Int";
            }
        }
        out _ {
            @FpNodePresentation {
                :>> typeLabel = "Maybe Int";
                :>> label = "";
            }
        }
    }
    action def MatchMaybe {
        in result {
            @FpNodePresentation {
                :>> typeLabel = "Maybe Int";
            }
        }
        out _ {
            @FpNodePresentation {
                :>> typeLabel = "handled result";
                :>> label = "";
            }
        }
    }
    action def NullableDivide {
        in numerator {
            @FpNodePresentation {
                :>> typeLabel = "Int";
            }
        }
        in denominator {
            @FpNodePresentation {
                :>> typeLabel = "Int";
            }
        }
        out _ {
            @FpNodePresentation {
                :>> typeLabel = "Int or null";
                :>> label = "";
            }
        }
    }
    action def UncheckedUse {
        in result {
            @FpNodePresentation {
                :>> typeLabel = "Int or null";
            }
        }
        out _ {
            @FpNodePresentation {
                :>> typeLabel = "runtime failure if null";
                :>> label = "";
            }
        }
    }

    action def AbsenceHandling {
        item numerator {
            @FpNodePresentation {
                :>> label = "10";
            }
        }
        item denominator {
            @FpNodePresentation {
                :>> label = "0";
            }
        }
        action divide : SafeDivide;
        decide outcome;
        action match : MatchMaybe;
        action nullableDivide : NullableDivide;
        action unchecked : UncheckedUse;

        flow from numerator to divide;
        flow from denominator to divide;
        flow from divide to outcome;
        flow from outcome to match : "Nothing or Just — handle both";
        flow from numerator to nullableDivide;
        flow from denominator to nullableDivide;
        flow from nullableDivide to unchecked : "nullable result — unchecked";
    }

    view diagram : FpActivityView {
        doc /* Sum types make absence explicit */
        expose AbsenceHandling;
        render fpActivityDiagram;
    }
}
