package MaybeOverview {
    private import FpDiagram::*;

    action def MaybeBind {
        in  ma {
            @FpNodePresentation {
                :>> typeLabel = "Maybe a";
            }
        }
        in  f {
            @FpNodePresentation {
                :>> typeLabel = "a ⟶ Maybe b";
            }
        }
        out mb {
            @FpNodePresentation {
                :>> typeLabel = "Maybe b";
            }
        }
    }

    action def MaybeProcess {
        item input {
            out value;
            @FpNodePresentation {
                :>> label = "Maybe Int";
                :>> role = "value";
                :>> tooltip = "Just 10";
            }
        }
        action bind1 : MaybeBind {
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = "bind applies safeDivide(2) to Just 10, producing Just 5.";
            }
        }
        item divideByTwo {
            out value;
            @FpNodePresentation {
                :>> label = "Int ⟶ Maybe Int";
                :>> role = "hof";
                :>> tooltip = "safeDivide(2) : Int ⟶ Maybe Int";
            }
        }
        action bind2 : MaybeBind {
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = "bind applies safeDivide(0) to Just 5; division by zero returns Nothing.";
            }
        }
        item divideByZero {
            out value;
            @FpNodePresentation {
                :>> label = "Int ⟶ Maybe Int";
                :>> role = "hof";
                :>> tooltip = "safeDivide(0) : Int ⟶ Maybe Int";
            }
        }
        action bind3 : MaybeBind {
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = "Nothing passes through unchanged; the next function is not called.";
            }
        }
        item divideByOne {
            out value;
            @FpNodePresentation {
                :>> label = "Int ⟶ Maybe Int";
                :>> role = "hof";
                :>> tooltip = "safeDivide(1) : Int ⟶ Maybe Int — skipped because the input is Nothing.";
            }
        }
        item result {
            in value;
            @FpNodePresentation {
                :>> label = "Maybe Int";
                :>> role = "type";
                :>> tooltip = "Nothing — the first failed step short-circuits the remaining chain.";
            }
        }

        flow from input.value to bind1.ma { @FpEdgePresentation { :>> label = "Maybe Int"; } }
        flow from divideByTwo.value to bind1.f { @FpEdgePresentation { :>> label = "Int ⟶ Maybe Int"; } }
        flow from bind1.mb to bind2.ma { @FpEdgePresentation { :>> label = "Maybe Int"; } }
        flow from divideByZero.value to bind2.f { @FpEdgePresentation { :>> label = "Int ⟶ Maybe Int"; } }
        flow from bind2.mb to bind3.ma { @FpEdgePresentation { :>> label = "Maybe Int"; } }
        flow from divideByOne.value to bind3.f { @FpEdgePresentation { :>> label = "Int ⟶ Maybe Int"; } }
        flow from bind3.mb to result.value { @FpEdgePresentation { :>> label = "Maybe Int"; } }
        first bind1 then bind2;
        first bind2 then bind3;
    }

    view diagram : FpActivityView {
        @FpViewPresentation {
            :>> name = "Maybe bind";
            :>> direction = "LR";
        }
        doc /*Maybe bind propagates Nothing and skips the remaining functions*/
        expose MaybeProcess;
        render fpActivityDiagram;
    }
}
