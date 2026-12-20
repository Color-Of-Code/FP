// SysML v2 — Cont monad IBD: the Cont that bind returns
// (>>=) :: Cont r a ⟶ (a ⟶ Cont r b) ⟶ Cont r b      m >>= f = join (fmap f m)
//
// Generic shape: see docs/19-monad/monad-ibd.sysml. Cont r b = (b ⟶ r) ⟶ r, so the «block»
// frame is the Cont that bind returns: its boundary ports are its call interface — the final
// continuation k in, the answer r out. The two things bind was applied to, ma and f, are fixed
// (captured) inside. Here fmap and join are fused into what Cont actually does — an
// inversion of control:
//   • f and k are wrapped into a NEW continuation k' = \a -> f a k
//   • the original computation ma receives k' and calls it with its result
// So the current step runs LAST — it hands control into the rest of the chain.

package ContSignature {
    private import FpDiagram::*;

    part def bound {
        port k {
            in value;
            @FpNodePresentation {
                :>> typeLabel = "b ⟶ r";
                :>> tooltip = "k : b ⟶ r — the final continuation: what to do with b once everything is done. Supplied each time the Cont is run.";
            }
        }
        port result {
            out value;
            @FpNodePresentation {
                :>> typeLabel = "r";
                :>> tooltip = "r — the final answer of the whole computation; callCC can capture k to exit early";
            }
        }

        part ma {
            @FpNodePresentation {
                :>> typeLabel = "Cont r a — captured";
                :>> role = "hof";
                :>> tooltip = "ma : Cont r a = (a ⟶ r) ⟶ r — a suspended computation waiting for its continuation; fixed when bind was applied";
            }
        }
        part f {
            @FpNodePresentation {
                :>> typeLabel = "a ⟶ Cont r b — captured";
                :>> role = "hof";
                :>> tooltip = "f : a ⟶ Cont r b — user code; given result a, builds the next continuation-based step; fixed when bind was applied";
            }
        }

        part bridge {
            @FpNodePresentation {
                :>> typeLabel = "λa → (f a) k";
                :>> role = "function";
                :>> tooltip = "Builds the new continuation k' = \\a -> f a k.\nWhen k' receives a, it runs f a and hands it the ORIGINAL continuation k — this is the Cont-specific join.";
            }
            port f {
                in value;
                @FpNodePresentation {
                    :>> typeLabel = "a ⟶ Cont r b";
                }
            }
            port k {
                in value;
                @FpNodePresentation {
                    :>> typeLabel = "b ⟶ r";
                }
            }
            port k2 {
                out value;
                @FpNodePresentation {
                    :>> typeLabel = "a ⟶ r";
                }
            }
        }
        part run {
            @FpNodePresentation {
                :>> typeLabel = "ma k'";
                :>> role = "function";
                :>> tooltip = "Run the original computation, handing it k' instead of k. It decides if and when to call k' (once, many times, or never — callCC, early exit).";
            }
            port m {
                in value;
                @FpNodePresentation {
                    :>> typeLabel = "Cont r a";
                }
            }
            port k2 {
                in value;
                @FpNodePresentation {
                    :>> typeLabel = "a ⟶ r";
                }
            }
            port _ {
                out value;
                @FpNodePresentation {
                    :>> typeLabel = "r";
                    :>> label = "";
                }
            }
        }

        connection connect f to bridge.f { @FpEdgePresentation { :>> label = "captured"; } }
        connection connect k to bridge.k { @FpEdgePresentation { :>> label = "final continuation"; } }
        connection connect bridge.k2 to run.k2 { @FpEdgePresentation { :>> label = "new continuation k'"; } }
        connection connect ma to run.m { @FpEdgePresentation { :>> label = "captured"; } }
        connection connect run._     to result;
    }

    view diagram : FpIbdView {
        @FpViewPresentation {
            :>> name = "bind";
        }
        doc /*bind :: Cont r a ⟶ (a ⟶ Cont r b) ⟶ Cont r b — inside bind: f and k are wrapped into a new continuation handed to ma, so the current step runs last — also called: Bind, >>=*/
        expose bound;
        render fpIbdDiagram;
    }
}
