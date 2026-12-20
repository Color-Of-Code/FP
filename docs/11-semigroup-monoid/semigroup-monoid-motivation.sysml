package SemigroupMonoidMotivation {
    private import FpDiagram::*;

    action def Mconcat {
        in combine {
            @FpNodePresentation {
                :>> typeLabel = "a ⟶ a ⟶ a";
            }
        }
        in identity : a;
        in values {
            @FpNodePresentation {
                :>> typeLabel = "List a";
            }
        }
        out _ : a {
            @FpNodePresentation {
                :>> label = "";
            }
        }
    }

    action def GenericAggregation {
        item combine {
            @FpNodePresentation {
                :>> label = "(<>) :: a ⟶ a ⟶ a";
                :>> role = "hof";
                :>> tooltip = "The type's associative operation is supplied as a value.";
            }
        }
        item identity {
            @FpNodePresentation {
                :>> label = "mempty :: a";
                :>> role = "value";
                :>> tooltip = "The monoid identity starts the fold.";
            }
        }
        item values {
            @FpNodePresentation {
                :>> label = "values :: List a";
            }
        }
        action mconcat : Mconcat {
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = "One aggregation function works for any Monoid instance.";
            }
        }

        flow from combine to mconcat;
        flow from identity to mconcat;
        flow from values to mconcat;
    }

    view diagram : FpActivityView {
        doc /* One mconcat works for every Monoid instance */
        expose GenericAggregation;
        render fpActivityDiagram;
    }
}
