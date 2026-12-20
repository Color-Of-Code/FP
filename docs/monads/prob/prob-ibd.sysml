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
        port in  ma {
            @FpNodePresentation {
                :>> typeLabel = "Prob a";
                :>> tooltip = "Prob a = [(a, p)] — each possible outcome a paired with its probability p. Probabilities sum to 1.";
            }
        }
        port in  f {
            @FpNodePresentation {
                :>> typeLabel = "a ⟶ Prob b";
                :>> tooltip = "f : a ⟶ Prob b — user code; conditional distribution: given outcome a, a distribution over b";
            }
        }
        port out mb {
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
            port in  _ {
                @FpNodePresentation {
                    :>> typeLabel = "Prob a";
                    :>> label = "";
                }
            }
            port out a {
                @FpNodePresentation {
                    :>> typeLabel = "a";
                }
            }
            port out pa {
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
            port in  f {
                @FpNodePresentation {
                    :>> typeLabel = "a ⟶ Prob b";
                }
            }
            port in  a {
                @FpNodePresentation {
                    :>> typeLabel = "a";
                }
            }
            port out _ {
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
            port in  d {
                @FpNodePresentation {
                    :>> typeLabel = "Prob b";
                }
            }
            port in  pa {
                @FpNodePresentation {
                    :>> typeLabel = "pa";
                }
            }
            port out _ {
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
            port in  _ {
                @FpNodePresentation {
                    :>> typeLabel = "Prob b";
                    :>> label = "";
                }
            }
            port out _ {
                @FpNodePresentation {
                    :>> typeLabel = "Prob b";
                    :>> label = "";
                }
            }
        }

        connection connect ma          to outcomes._ : "wrapped";
        connection connect f           to call.f : "user code";
        connection connect outcomes.a  to call.a : "once per outcome";
        connection connect call._      to weight.d : "P(B | A=a)";
        connection connect outcomes.pa to weight.pa : "pa bypasses f";
        connection connect weight._    to merge_branches._ : "weighted branch";
        connection connect merge_branches._ to mb;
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
