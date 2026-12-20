package SemigroupMonoidMotivation {
    private import FpDiagram::*;

    item def a;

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
            out value;
            @FpNodePresentation {
                :>> label = "(<>) :: a ⟶ a ⟶ a";
                :>> role = "hof";
                :>> tooltip = "The type's associative operation is supplied as a value.";
            }
        }
        item identity {
            out value;
            @FpNodePresentation {
                :>> label = "mempty :: a";
                :>> role = "value";
                :>> tooltip = "The monoid identity starts the fold.";
            }
        }
        item values {
            out value;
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

        flow from combine.value to mconcat.combine;
        flow from identity.value to mconcat.identity;
        flow from values.value to mconcat.values;
    }

    view diagram : FpActivityView {
        doc /* One mconcat works for every Monoid instance */
        expose GenericAggregation;
        render fpActivityDiagram;
    }
}
