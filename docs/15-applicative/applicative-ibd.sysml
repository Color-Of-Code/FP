// SysML v2 — applicative IBD: what happens inside <*>
// (<*>) :: F(a ⟶ b) ⟶ Fa ⟶ Fb      ff <*> fa = fmap apply (pair ff fa)
//
// Reading guide:
//   • the «block» frame is <*>; its boundary ports are its whole call interface:
//     the wrapped function F (a ⟶ b), the wrapped value F a, and the wrapped result F b
//   • pair is the Applicative-specific part: it combines two independent contexts
//     into one context holding both values (Maybe needs both Just, List takes all
//     combinations, Validation collects both errors)
//   • fmap apply then applies the function to its argument under F; no user code
//     is involved, and — unlike bind — nothing computed in the first step can
//     influence which effect comes next
//   • the pair F ((a ⟶ b), a) exists only inside the block

package ApplicativeSignature {
    private import FpDiagram::*;

    part def ap {
        port ff {
            in value;
            @FpNodePresentation {
                :>> typeLabel = "F (a ⟶ b)";
                :>> tooltip = "F (a ⟶ b) — a function already lifted into the applicative context";
            }
        }
        port fa {
            in value;
            @FpNodePresentation {
                :>> typeLabel = "F a";
                :>> tooltip = "F a — value inside the same context F";
            }
        }
        port fb {
            out value;
            @FpNodePresentation {
                :>> typeLabel = "F b";
                :>> tooltip = "F b — result in context F";
            }
        }

        part pair {
            @FpNodePresentation {
                :>> typeLabel = "F (a ⟶ b) × F a ⟶ F ((a ⟶ b), a)";
                :>> role = "function";
                :>> tooltip = "pair :: F x ⟶ F y ⟶ F (x, y) — the Applicative-specific part (the monoidal structure of F). Combines both contexts: Maybe needs both Just, List takes all combinations, Validation accumulates both errors, IO runs both effects in order.";
            }
            port ff {
                in value;
                @FpNodePresentation {
                    :>> typeLabel = "F (a ⟶ b)";
                }
            }
            port fa {
                in value;
                @FpNodePresentation {
                    :>> typeLabel = "F a";
                }
            }
            port _ {
                out value;
                @FpNodePresentation {
                    :>> typeLabel = "F ((a ⟶ b), a)";
                    :>> label = "";
                }
            }
        }
        part fmap {
            @FpNodePresentation {
                :>> typeLabel = "F ((a ⟶ b), a) ⟶ F b";
                :>> role = "function";
                :>> tooltip = "fmap apply :: F ((a ⟶ b), a) ⟶ F b — from Functor. apply (f, a) = f a, mapped under the combined context.";
            }
            port _ {
                in value;
                @FpNodePresentation {
                    :>> typeLabel = "F ((a ⟶ b), a)";
                    :>> label = "";
                }
            }
            port result {
                out value;
                @FpNodePresentation {
                    :>> typeLabel = "F b";
                    :>> label = "";
                }
            }
        }

        connection connect ff to pair.ff { @FpEdgePresentation { :>> label = "wrapped function"; } }
        connection connect fa to pair.fa { @FpEdgePresentation { :>> label = "wrapped value"; } }
        connection connect pair._ to fmap._ { @FpEdgePresentation { :>> label = "paired (internal only)"; } }
        connection connect fmap.result   to fb;
    }

    view diagram : FpIbdView {
        @FpViewPresentation {
            :>> name = "<*>";
        }
        doc /*(<*>) :: F(a ⟶ b) ⟶ Fa ⟶ Fb — inside <*>: pair the two contexts, then fmap apply*/
        expose ap;
        render fpIbdDiagram;
    }
}
