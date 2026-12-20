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
            @FpNodePresentation {
                :>> label = "Int ⟶ Maybe Int";
                :>> role = "hof";
                :>> tooltip = "safeDivide(1) : Int ⟶ Maybe Int — skipped because the input is Nothing.";
            }
        }
        item result {
            @FpNodePresentation {
                :>> label = "Maybe Int";
                :>> role = "type";
                :>> tooltip = "Nothing — the first failed step short-circuits the remaining chain.";
            }
        }

        flow from input to bind1 : "Maybe Int";
        flow from divideByTwo to bind1 : "Int ⟶ Maybe Int";
        flow from bind1 to bind2 : "Maybe Int";
        flow from divideByZero to bind2 : "Int ⟶ Maybe Int";
        flow from bind2 to bind3 : "Maybe Int";
        flow from divideByOne to bind3 : "Int ⟶ Maybe Int";
        flow from bind3 to result : "Maybe Int";
        succession bind1 then bind2;
        succession bind2 then bind3;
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
