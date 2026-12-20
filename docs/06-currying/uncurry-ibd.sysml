// SysML v2 — currying IBD: the function that uncurry returns
// uncurry :: (a ⟶ b ⟶ c) ⟶ ((a, b) ⟶ c)      uncurry g (a, b) = g a b
//
// Reading guide:
//   • the «block» frame is the tupled function; its boundary ports are its call interface:
//     the pair p in, the result out
//   • g is fixed (captured) when uncurry builds the function — it lives inside
//   • the pair is taken apart, and g is applied in two stages — exactly the two calls a
//     curried function expects
//   • the function returned by the first stage exists only inside the block

package UncurrySignature {
    private import FpDiagram::*;

    part def uncurried {
        port in  p {
            @FpNodePresentation {
                :>> typeLabel = "(a, b)";
                :>> tooltip = "p : (a, b) — actual parameter, supplied on every call: h (x, y)";
            }
        }
        port out result {
            @FpNodePresentation {
                :>> typeLabel = "c";
                :>> tooltip = "result : c — what each call returns";
            }
        }

        part g {
            @FpNodePresentation {
                :>> typeLabel = "a ⟶ b ⟶ c — captured";
                :>> role = "hof";
                :>> tooltip = "g : a ⟶ b ⟶ c — fixed when uncurry was applied; takes the arguments one call at a time";
            }
        }

        part unpair {
            @FpNodePresentation {
                :>> typeLabel = "(a, b)";
                :>> role = "function";
                :>> tooltip = "Take the pair apart into the two arguments g expects, one per call.";
            }
            port in  _ {
                @FpNodePresentation {
                    :>> typeLabel = "(a, b)";
                    :>> label = "";
                }
            }
            port out a {
                @FpNodePresentation {
                    :>> typeLabel = "a";
                }
            }
            port out b {
                @FpNodePresentation {
                    :>> typeLabel = "b";
                }
            }
        }
        part stage1 {
            @FpNodePresentation {
                :>> typeLabel = "g a";
                :>> role = "function";
                :>> tooltip = "First call: g a returns a function still waiting for b.";
            }
            port in  g {
                @FpNodePresentation {
                    :>> typeLabel = "a ⟶ b ⟶ c";
                }
            }
            port in  a {
                @FpNodePresentation {
                    :>> typeLabel = "a";
                }
            }
            port out _ {
                @FpNodePresentation {
                    :>> typeLabel = "b ⟶ c";
                    :>> label = "";
                }
            }
        }
        part stage2 {
            @FpNodePresentation {
                :>> typeLabel = "(g a) b";
                :>> role = "function";
                :>> tooltip = "Second call: apply the returned function to b.";
            }
            port in  h {
                @FpNodePresentation {
                    :>> typeLabel = "b ⟶ c";
                }
            }
            port in  b {
                @FpNodePresentation {
                    :>> typeLabel = "b";
                }
            }
            port out _ {
                @FpNodePresentation {
                    :>> typeLabel = "c";
                    :>> label = "";
                }
            }
        }

        connection connect p         to unpair._ : "pair";
        connection connect g         to stage1.g : "captured";
        connection connect unpair.a  to stage1.a : "1st argument";
        connection connect stage1._  to stage2.h : "b ⟶ c (internal only)";
        connection connect unpair.b  to stage2.b : "2nd argument";
        connection connect stage2._  to result;
    }

    view diagram : FpIbdView {
        @FpViewPresentation {
            :>> name = "uncurry";
        }
        doc /*uncurry :: (a ⟶ b ⟶ c) ⟶ ((a, b) ⟶ c) — inside uncurry: the pair is taken apart and g is applied in two stages*/
        expose uncurried;
        render fpIbdDiagram;
    }
}
