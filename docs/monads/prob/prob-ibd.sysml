// SysML v2 — Prob monad IBD: inside bind
// (>>=) :: Prob a ⟶ (a ⟶ Prob b) ⟶ Prob b      m >>= f = join (fmap f m)
//
// Generic shape: see docs/19-monad/monad-ibd.sysml. Like List, but every branch carries
// a weight:
//   • each outcome a (probability pa) is fed to f; pa bypasses f
//   • f returns a distribution over b; its probabilities are scaled by pa
//   • all scaled branches are merged — the law of total probability
//     P(B=b) = sum over a of P(B=b | A=a) * P(A=a)

package ProbSignature {
    private import FpDiagram::*;

    part def 'bind' {
        port ma {
            in value;
            @FpNodePresentation {
                :>> typeLabel = "Prob a";
                :>> tooltip = "Prob a = [(a, p)] — each possible outcome a paired with its probability p. Probabilities sum to 1.";
            }
        }
        port f {
            in value;
            @FpNodePresentation {
                :>> typeLabel = "a ⟶ Prob b";
                :>> tooltip = "f : a ⟶ Prob b — user code; conditional distribution: given outcome a, a distribution over b";
            }
        }
        port mb {
            out value;
            @FpNodePresentation {
                :>> typeLabel = "Prob b";
                :>> tooltip = "Prob b — the marginal distribution over b";
            }
        }

        part outcomes {
            @FpNodePresentation {
                :>> typeLabel = "(a, pa) in ma";
                :>> role = "function";
                :>> tooltip = "Fan-out over the outcomes: each (a, pa) is emitted separately; the probability pa is kept apart from the value.";
            }
            port _ {
                in value;
                @FpNodePresentation {
                    :>> typeLabel = "Prob a";
                    :>> label = "";
                }
            }
            port a {
                out value;
                @FpNodePresentation {
                    :>> typeLabel = "a";
                }
            }
            port pa {
                out value;
                @FpNodePresentation {
                    :>> typeLabel = "pa";
                }
            }
        }
        part call {
            @FpNodePresentation {
                :>> typeLabel = "f a";
                :>> role = "function";
                :>> tooltip = "Applied once per outcome; returns the conditional distribution P(B | A=a).";
            }
            port f {
                in value;
                @FpNodePresentation {
                    :>> typeLabel = "a ⟶ Prob b";
                }
            }
            port a {
                in value;
                @FpNodePresentation {
                    :>> typeLabel = "a";
                }
            }
            port _ {
                out value;
                @FpNodePresentation {
                    :>> typeLabel = "Prob b";
                    :>> label = "";
                }
            }
        }
        part weight {
            @FpNodePresentation {
                :>> typeLabel = "scale by pa";
                :>> role = "function";
                :>> tooltip = "Multiply every probability pb in f a by pa: each (b, pb) becomes (b, pa*pb).";
            }
            port d {
                in value;
                @FpNodePresentation {
                    :>> typeLabel = "Prob b";
                }
            }
            port pa {
                in value;
                @FpNodePresentation {
                    :>> typeLabel = "pa";
                }
            }
            port _ {
                out value;
                @FpNodePresentation {
                    :>> typeLabel = "Prob b";
                    :>> label = "";
                }
            }
        }
        part merge_branches {
            @FpNodePresentation {
                :>> typeLabel = "concat, add equal b";
                :>> role = "function";
                :>> tooltip = "The Prob-specific join: concatenate all weighted branches and add the weights of equal outcomes b.";
            }
            port _ {
                in value;
                @FpNodePresentation {
                    :>> typeLabel = "Prob b";
                    :>> label = "";
                }
            }
            port result {
                out value;
                @FpNodePresentation {
                    :>> typeLabel = "Prob b";
                    :>> label = "";
                }
            }
        }

        connection connect ma to outcomes._ { @FpEdgePresentation { :>> label = "wrapped"; } }
        connection connect f to call.f { @FpEdgePresentation { :>> label = "user code"; } }
        connection connect outcomes.a to call.a { @FpEdgePresentation { :>> label = "once per outcome"; } }
        connection connect call._ to weight.d { @FpEdgePresentation { :>> label = "P(B | A=a)"; } }
        connection connect outcomes.pa to weight.pa { @FpEdgePresentation { :>> label = "pa bypasses f"; } }
        connection connect weight._ to merge_branches._ { @FpEdgePresentation { :>> label = "weighted branch"; } }
        connection connect merge_branches.result to mb;
    }

    view diagram : FpIbdView {
        @FpViewPresentation {
            :>> name = "bind";
        }
        doc /*bind :: Prob a ⟶ (a ⟶ Prob b) ⟶ Prob b — inside bind: each outcome is fed to f, its branch is scaled by pa, and all branches are merged — also called: flatMap, SelectMany, >>=*/
        expose 'bind';
        render fpIbdDiagram;
    }
}
