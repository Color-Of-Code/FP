// SysML v2 — recursion schemes IBD: the function that cata returns
// cata :: Functor f => (f a ⟶ a) ⟶ Fix f ⟶ a      cata alg = alg ∘ fmap (cata alg) ∘ unFix
//
// Reading guide:
//   • the «block» frame is the reducer Fix F ⟶ a; its boundary ports are its call interface:
//     the structure t in, the reduced result out
//   • the algebra alg is fixed (captured) when cata is applied — it lives inside
//   • unFix peels one layer off t, exposing its children as F (Fix F)
//   • fmap (cata alg) is the recursion: it is this very block, applied to every child
//     under F — after it, each child has already been reduced to an a
//   • alg never recurses; it sees one layer F a and reduces it to a single a
//   • the same fmap-then-combine shape as bind: fmap first, then collapse one layer

package RecursionSchemesSignature {
    private import FpDiagram::*;

    part def reducer {
        port t {
            in value;
            @FpNodePresentation {
                :>> typeLabel = "Fix F";
                :>> tooltip = "t : Fix F — the structure to reduce, supplied on every call";
            }
        }
        port result {
            out value;
            @FpNodePresentation {
                :>> typeLabel = "a";
                :>> tooltip = "result : a — the whole structure reduced to a single value";
            }
        }

        part alg {
            @FpNodePresentation {
                :>> typeLabel = "F a ⟶ a — captured";
                :>> role = "hof";
                :>> tooltip = "alg : F a ⟶ a — the algebra: what to do at one node, given its already-reduced children; fixed when cata was applied";
            }
        }

        part unfix {
            @FpNodePresentation {
                :>> typeLabel = "unFix";
                :>> role = "function";
                :>> tooltip = "unFix :: Fix F ⟶ F (Fix F) — peel one layer: the node's constructor with its children still unreduced.";
            }
            port _ {
                in value;
                @FpNodePresentation {
                    :>> typeLabel = "Fix F";
                    :>> label = "";
                }
            }
            port result {
                out value;
                @FpNodePresentation {
                    :>> typeLabel = "F (Fix F)";
                    :>> label = "";
                }
            }
        }
        part recurse {
            @FpNodePresentation {
                :>> typeLabel = "fmap (cata alg)";
                :>> role = "function";
                :>> tooltip = "fmap (cata alg) :: F (Fix F) ⟶ F a — the recursion. cata alg is this very block, applied to every child under F; the shape of the layer is kept.";
            }
            port alg {
                in value;
                @FpNodePresentation {
                    :>> typeLabel = "F a ⟶ a";
                }
            }
            port _ {
                in value;
                @FpNodePresentation {
                    :>> typeLabel = "F (Fix F)";
                    :>> label = "";
                }
            }
            port result {
                out value;
                @FpNodePresentation {
                    :>> typeLabel = "F a";
                    :>> label = "";
                }
            }
        }
        part apply {
            @FpNodePresentation {
                :>> typeLabel = "alg";
                :>> role = "function";
                :>> tooltip = "alg :: F a ⟶ a — applied exactly once per node, on a layer whose children are already reduced.";
            }
            port alg {
                in value;
                @FpNodePresentation {
                    :>> typeLabel = "F a ⟶ a";
                }
            }
            port _ {
                in value;
                @FpNodePresentation {
                    :>> typeLabel = "F a";
                    :>> label = "";
                }
            }
            port result {
                out value;
                @FpNodePresentation {
                    :>> typeLabel = "a";
                    :>> label = "";
                }
            }
        }

        connection connect t to unfix._ { @FpEdgePresentation { :>> label = "structure"; } }
        connection connect unfix.result to recurse._ { @FpEdgePresentation { :>> label = "children (internal only)"; } }
        connection connect alg to recurse.alg { @FpEdgePresentation { :>> label = "same algebra"; } }
        connection connect recurse.result to apply._ { @FpEdgePresentation { :>> label = "children reduced"; } }
        connection connect alg to apply.alg { @FpEdgePresentation { :>> label = "algebra"; } }
        connection connect apply.result    to result;
    }

    view diagram : FpIbdView {
        @FpViewPresentation {
            :>> name = "cata";
        }
        doc /*cata :: (F a ⟶ a) ⟶ Fix F ⟶ a — inside cata: unFix one layer, fmap cata over its children, then apply alg once*/
        expose reducer;
        render fpIbdDiagram;
    }
}
