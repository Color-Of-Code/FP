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
            @FpNodePresentation {
                :>> label = "Maybe a";
                :>> role = "type";
            }
        }
        item f {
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
            @FpNodePresentation {
                :>> label = "Maybe (Maybe b)";
            }
        }
        action flatten : Flatten;
        item flattened {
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
            @FpNodePresentation {
                :>> label = "Maybe b";
            }
        }

        flow from ma to fmap;
        flow from f to fmap;
        flow from fmap to nested;
        flow from nested to flatten;
        flow from flatten to flattened;
        flow from ma to 'bind';
        flow from f to 'bind';
        flow from 'bind' to bound;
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
