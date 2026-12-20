package EitherOverview {
    private import FpDiagram::*;

    action def EitherBind {
        in  ma {
            @FpNodePresentation {
                :>> typeLabel = "Either Error a";
            }
        }
        in  f {
            @FpNodePresentation {
                :>> typeLabel = "a ⟶ Either Error b";
            }
        }
        out mb {
            @FpNodePresentation {
                :>> typeLabel = "Either Error b";
            }
        }
    }

    action def EitherProcess {
        item input {
            out value;
            @FpNodePresentation {
                :>> label = "Either Error String";
                :>> role = "value";
                :>> tooltip = "Right \"abc\" — begin by parsing text that is not a number.";
            }
        }
        item parseAge {
            out value;
            @FpNodePresentation {
                :>> label = "String ⟶ Either Error Int";
                :>> role = "hof";
                :>> tooltip = "parseAge: String ⟶ Either Error Int";
            }
        }
        action bind1 : EitherBind {
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = "bind calls parseAge for Right; it propagates Left without calling the function.";
            }
        }
        item validateAge {
            out value;
            @FpNodePresentation {
                :>> label = "Int ⟶ Either Error Int";
                :>> role = "hof";
                :>> tooltip = "validateAge: Int ⟶ Either Error Int; skipped after a Left.";
            }
        }
        action bind2 : EitherBind {
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = "The Left parse error passes through unchanged; validateAge is not called.";
            }
        }
        item formatAge {
            out value;
            @FpNodePresentation {
                :>> label = "Int ⟶ Either Error String";
                :>> role = "hof";
                :>> tooltip = "formatAge: Int ⟶ Either Error String; skipped after a Left.";
            }
        }
        action bind3 : EitherBind {
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = "bind propagates the same Left error and does not call formatAge.";
            }
        }
        item result {
            in value;
            @FpNodePresentation {
                :>> label = "Either Error String";
                :>> role = "type";
                :>> tooltip = "Left \"not a number\" — the first error is preserved.";
            }
        }

        flow from input.value to bind1.ma { @FpEdgePresentation { :>> label = "Either Error String"; } }
        flow from parseAge.value to bind1.f { @FpEdgePresentation { :>> label = "String ⟶ Either Error Int"; } }
        flow from bind1.mb to bind2.ma { @FpEdgePresentation { :>> label = "Either Error Int"; } }
        flow from validateAge.value to bind2.f { @FpEdgePresentation { :>> label = "Int ⟶ Either Error Int"; } }
        flow from bind2.mb to bind3.ma { @FpEdgePresentation { :>> label = "Either Error Int"; } }
        flow from formatAge.value to bind3.f { @FpEdgePresentation { :>> label = "Int ⟶ Either Error String"; } }
        flow from bind3.mb to result.value { @FpEdgePresentation { :>> label = "Either Error String"; } }
        first bind1 then bind2;
        first bind2 then bind3;
    }

    view diagram : FpActivityView {
        @FpViewPresentation {
            :>> name = "Either";
            :>> direction = "LR";
        }
        doc /*Either bind propagates the first Left error and skips later functions*/
        expose EitherProcess;
        render fpActivityDiagram;
    }
}
