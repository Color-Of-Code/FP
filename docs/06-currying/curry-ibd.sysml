// SysML v2 — currying IBD: the function that curry returns
// curry :: ((a, b) ⟶ c) ⟶ (a ⟶ b ⟶ c)      curry f a b = f (a, b)
//
// Reading guide:
//   • the «block» frame is the curried function; its boundary ports are its call interface:
//     a arrives with the 1st call, b with the 2nd, the result is available after both
//   • f is fixed (captured) when curry builds the function — it lives inside, untouched
//   • the two separately delivered arguments are packed back into one pair for f — the only
//     thing curry changes is who delivers the arguments, and when

package CurrySignature {
    private import FpDiagram::*;

    part def curried {
        port a {
            in value;
            @FpNodePresentation {
                :>> typeLabel = "a";
                :>> tooltip = "a : first argument — actual parameter of the 1st call: (curry f) a";
            }
        }
        port b {
            in value;
            @FpNodePresentation {
                :>> typeLabel = "b";
                :>> tooltip = "b : second argument — actual parameter of the 2nd call: ((curry f) a) b";
            }
        }
        port result {
            out value;
            @FpNodePresentation {
                :>> typeLabel = "c";
                :>> tooltip = "result : c — available only after both calls";
            }
        }

        part f {
            @FpNodePresentation {
                :>> typeLabel = "(a, b) ⟶ c — captured";
                :>> role = "hof";
                :>> tooltip = "f : (a, b) ⟶ c — fixed when curry was applied; takes both arguments at once, as a pair";
            }
        }

        part pack {
            @FpNodePresentation {
                :>> typeLabel = "(a, b)";
                :>> role = "function";
                :>> tooltip = "Pack the two separately delivered arguments into the pair that f expects.";
            }
            port a {
                in value;
                @FpNodePresentation {
                    :>> typeLabel = "a";
                }
            }
            port b {
                in value;
                @FpNodePresentation {
                    :>> typeLabel = "b";
                }
            }
            port _ {
                out value;
                @FpNodePresentation {
                    :>> typeLabel = "(a, b)";
                    :>> label = "";
                }
            }
        }
        part run {
            @FpNodePresentation {
                :>> typeLabel = "f (a, b)";
                :>> role = "function";
                :>> tooltip = "The original function, applied to the pair.";
            }
            port f {
                in value;
                @FpNodePresentation {
                    :>> typeLabel = "(a, b) ⟶ c";
                }
            }
            port p {
                in value;
                @FpNodePresentation {
                    :>> typeLabel = "(a, b)";
                }
            }
            port _ {
                out value;
                @FpNodePresentation {
                    :>> typeLabel = "c";
                    :>> label = "";
                }
            }
        }

        connection connect a to pack.a { @FpEdgePresentation { :>> label = "1st call"; } }
        connection connect b to pack.b { @FpEdgePresentation { :>> label = "2nd call"; } }
        connection connect pack._ to run.p { @FpEdgePresentation { :>> label = "pair (internal only)"; } }
        connection connect f to run.f { @FpEdgePresentation { :>> label = "captured"; } }
        connection connect run._   to result;
    }

    view diagram : FpIbdView {
        @FpViewPresentation {
            :>> name = "curry";
        }
        doc /*curry :: ((a, b) ⟶ c) ⟶ (a ⟶ b ⟶ c) — inside curry: the two separately supplied arguments are packed into a pair for f*/
        expose curried;
        render fpIbdDiagram;
    }
}
