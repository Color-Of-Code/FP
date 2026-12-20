package MonadMotivation {
    private import FpDiagram::*;

    action def MapEffect {
        in  ma {
            @FpNodePresentation {
                :>> typeLabel = "Maybe a";
            }
        }
        in  f {
            @FpNodePresentation {
                :>> typeLabel = "a -> Maybe b";
            }
        }
        out nested {
            @FpNodePresentation {
                :>> typeLabel = "Maybe (Maybe b)";
            }
        }
    }

    action def Flatten {
        in  nested {
            @FpNodePresentation {
                :>> typeLabel = "Maybe (Maybe b)";
            }
        }
        out result {
            @FpNodePresentation {
                :>> typeLabel = "Maybe b";
            }
        }
    }

    action def Bind {
        in  ma {
            @FpNodePresentation {
                :>> typeLabel = "Maybe a";
            }
        }
        in  f {
            @FpNodePresentation {
                :>> typeLabel = "a -> Maybe b";
            }
        }
        out result {
            @FpNodePresentation {
                :>> typeLabel = "Maybe b";
            }
        }
    }

    action def BindComparison {
        item ma {
            out value;
            @FpNodePresentation {
                :>> label = "Maybe a";
                :>> role = "type";
            }
        }
        item f {
            out value;
            @FpNodePresentation {
                :>> label = "a -> Maybe b";
                :>> role = "hof";
                :>> tooltip = "The next computation may itself return Nothing.";
            }
        }

        action fmap : MapEffect {
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = "fmap applies f but leaves a nested Maybe.";
            }
        }
        item nested {
            inout value;
            @FpNodePresentation {
                :>> label = "Maybe (Maybe b)";
            }
        }
        action flatten : Flatten;
        item flattened {
            in value;
            @FpNodePresentation {
                :>> label = "Maybe b";
            }
        }

        action 'bind' : Bind {
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = "bind combines mapping and flattening in one step.";
            }
        }
        item bound {
            in value;
            @FpNodePresentation {
                :>> label = "Maybe b";
            }
        }

        flow from ma.value to fmap.ma;
        flow from f.value to fmap.f;
        flow from fmap.nested to nested.value;
        flow from nested.value to flatten.nested;
        flow from flatten.result to flattened.value;
        flow from ma.value to 'bind'.ma;
        flow from f.value to 'bind'.f;
        flow from 'bind'.result to bound.value;
    }

    view diagram : FpActivityView {
        @FpViewPresentation {
            :>> name = "bind";
            :>> direction = "LR";
        }
        doc /*monad motivation*/
        expose BindComparison;
        render fpActivityDiagram;
    }
}
