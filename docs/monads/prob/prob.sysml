package ProbabilityOverview {
    private import FpDiagram::*;

    item def Double;

    action def Uniform {
        in  values {
            @FpNodePresentation {
                :>> typeLabel = "List a";
            }
        }
        out dist {
            @FpNodePresentation {
                :>> typeLabel = "Prob a";
            }
        }
    }

    action def Probability {
        in  dist {
            @FpNodePresentation {
                :>> typeLabel = "Prob a";
            }
        }
        in  pred {
            @FpNodePresentation {
                :>> typeLabel = "a ⟶ Bool";
            }
        }
        out p    : Double;
    }

    action def ProbabilityProcess {
        item values {
            out value;
            @FpNodePresentation {
                :>> label = "List Outcome";
                :>> role = "value";
                :>> tooltip = "[Heads, Tails]";
            }
        }
        action uniform : Uniform {
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = "Assign equal weight 1/n to every possible outcome.";
            }
        }
        item dist {
            inout value;
            @FpNodePresentation {
                :>> label = "Prob Outcome";
                :>> role = "type";
                :>> tooltip = "A distribution of outcomes with probabilities that sum to 1.";
            }
        }
        item predicate {
            out value;
            @FpNodePresentation {
                :>> label = "Outcome ⟶ Bool";
                :>> role = "hof";
                :>> tooltip = "isHeads : Outcome ⟶ Bool";
            }
        }
        action probability : Probability {
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = "Sum the weights of outcomes for which the predicate is true.";
            }
        }
        item p : Double {
            in value : Double;
            @FpNodePresentation {
                :>> role = "value";
                :>> tooltip = "The total probability of Heads; for a fair two-outcome list this is 0.5.";
            }
        }

        flow from values.value to uniform.values { @FpEdgePresentation { :>> label = "List Outcome"; } }
        flow from uniform.dist to dist.value { @FpEdgePresentation { :>> label = "Prob Outcome"; } }
        flow from dist.value to probability.dist { @FpEdgePresentation { :>> label = "Prob Outcome"; } }
        flow from predicate.value to probability.pred { @FpEdgePresentation { :>> label = "Outcome ⟶ Bool"; } }
        flow from probability.p to p.value { @FpEdgePresentation { :>> label = "Double"; } }
        first uniform then probability;
    }

    view diagram : FpActivityView {
        @FpViewPresentation {
            :>> name = "Probability";
            :>> direction = "LR";
        }
        doc /*uniform assigns weights and probability sums matching outcomes*/
        expose ProbabilityProcess;
        render fpActivityDiagram;
    }
}
