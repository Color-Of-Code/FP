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
            out value;
            @FpNodePresentation {
                :>> label = "10";
            }
        }
        item denominator {
            out value;
            @FpNodePresentation {
                :>> label = "0";
            }
        }
        action divide : SafeDivide;
        decide outcome { inout value; }
        action match : MatchMaybe;
        action nullableDivide : NullableDivide;
        action unchecked : UncheckedUse;

        flow from numerator.value to divide.numerator;
        flow from denominator.value to divide.denominator;
        flow from divide._ to outcome.value;
        flow from outcome.value to match.result { @FpEdgePresentation { :>> label = "Nothing or Just — handle both"; } }
        flow from numerator.value to nullableDivide.numerator;
        flow from denominator.value to nullableDivide.denominator;
        flow from nullableDivide._ to unchecked.result { @FpEdgePresentation { :>> label = "nullable result — unchecked"; } }
    }

    view diagram : FpActivityView {
        doc /* Sum types make absence explicit */
        expose AbsenceHandling;
        render fpActivityDiagram;
    }
}
