// SysML v2 — traversable IBD: what happens inside traverse
// traverse :: (a ⟶ Fb) ⟶ Ta ⟶ F(Tb)      traverse f = sequence ∘ fmap f
//
// Reading guide:
//   • the «block» frame is traverse; its boundary ports are its whole call interface:
//     the effectful mapper f, the structure T a, and the effect-outside result F (T b)
//   • fmap is the Functor T mapping — it knows nothing about F, so every element
//     becomes an F b and the effects end up INSIDE the structure: T (F b)
//   • sequence swaps the layers using the Applicative F, combining all the
//     effects into a single outer F — the same role join plays in bind
//   • the intermediate T (F b) exists only inside the block

package TraversableSignature {
    private import FpDiagram::*;

    part def traverse {
        port f {
            in value;
            @FpNodePresentation {
                :>> typeLabel = "a ⟶ F b";
                :>> tooltip = "f : a ⟶ F b — effectful mapper applied to each element";
            }
        }
        port ta {
            in value;
            @FpNodePresentation {
                :>> typeLabel = "T a";
                :>> tooltip = "T a — traversable structure containing elements of type a";
            }
        }
        port ftb {
            out value;
            @FpNodePresentation {
                :>> typeLabel = "F (T b)";
                :>> tooltip = "F (T b) — effect on the outside, rebuilt structure on the inside";
            }
        }

        part fmap {
            @FpNodePresentation {
                :>> typeLabel = "T a ⟶ T (F b)";
                :>> role = "function";
                :>> tooltip = "fmap f :: T a ⟶ T (F b) — from Functor T. Applies f to every element and keeps the shape of the structure; each element is now an effect waiting to be combined.";
            }
            port f {
                in value;
                @FpNodePresentation {
                    :>> typeLabel = "a ⟶ F b";
                }
            }
            port _ {
                in value;
                @FpNodePresentation {
                    :>> typeLabel = "T a";
                    :>> label = "";
                }
            }
            port result {
                out value;
                @FpNodePresentation {
                    :>> typeLabel = "T (F b)";
                    :>> label = "";
                }
            }
        }
        part sequence {
            @FpNodePresentation {
                :>> typeLabel = "T (F b) ⟶ F (T b)";
                :>> role = "function";
                :>> tooltip = "sequence :: T (F b) ⟶ F (T b) — needs Applicative F. Runs the effects left to right and rebuilds the structure inside a single outer F: Maybe fails on any Nothing, List builds all combinations, IO runs the actions in order.";
            }
            port _ {
                in value;
                @FpNodePresentation {
                    :>> typeLabel = "T (F b)";
                    :>> label = "";
                }
            }
            port result {
                out value;
                @FpNodePresentation {
                    :>> typeLabel = "F (T b)";
                    :>> label = "";
                }
            }
        }

        connection connect ta to fmap._ { @FpEdgePresentation { :>> label = "structure"; } }
        connection connect f to fmap.f { @FpEdgePresentation { :>> label = "effectful mapper"; } }
        connection connect fmap.result to sequence._ { @FpEdgePresentation { :>> label = "effects inside (internal only)"; } }
        connection connect sequence.result to ftb;
    }

    view diagram : FpIbdView {
        @FpViewPresentation {
            :>> name = "traverse";
        }
        doc /*traverse :: (a ⟶ Fb) ⟶ Ta ⟶ F(Tb) — inside traverse: fmap f, then sequence swaps T (F b) into F (T b)*/
        expose traverse;
        render fpIbdDiagram;
    }
}
