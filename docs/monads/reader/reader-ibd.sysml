// SysML v2 — Reader monad IBD: the Reader that bind returns
// (>>=) :: Reader r a ⟶ (a ⟶ Reader r b) ⟶ Reader r b      m >>= f = join (fmap f m)
//
// Generic shape: see docs/19-monad/monad-ibd.sysml. A Reader is a function r ⟶ b, so the
// «block» frame is the Reader that bind returns: its boundary ports are its call interface —
// the environment r in, the result b out. The two things bind was applied to, ma and f, are
// fixed (captured) inside. Here fmap and join are fused into what Reader actually does:
//   • the SAME r is handed to the first computation and to the one f builds from its result
//   • r is read-only: it is shared, never consumed or modified

package ReaderSignature {
    private import FpDiagram::*;

    part def bound {
        port r {
            in value;
            @FpNodePresentation {
                :>> typeLabel = "r";
                :>> tooltip = "r — the read-only environment, supplied each time the Reader is run";
            }
        }
        port result {
            out value;
            @FpNodePresentation {
                :>> typeLabel = "b";
                :>> tooltip = "result : b — the result of running the composed Reader with r";
            }
        }

        part ma {
            @FpNodePresentation {
                :>> typeLabel = "Reader r a — captured";
                :>> role = "hof";
                :>> tooltip = "ma : Reader r a — a computation waiting for env r; fixed when bind was applied";
            }
        }
        part f {
            @FpNodePresentation {
                :>> typeLabel = "a ⟶ Reader r b — captured";
                :>> role = "hof";
                :>> tooltip = "f : a ⟶ Reader r b — user code; given a, produces a new computation waiting for r; fixed when bind was applied";
            }
        }

        part run_ma {
            @FpNodePresentation {
                :>> typeLabel = "ma r";
                :>> role = "function";
                :>> tooltip = "Run the first computation with the environment: ma r.";
            }
            port m {
                in value;
                @FpNodePresentation {
                    :>> typeLabel = "Reader r a";
                }
            }
            port r {
                in value;
                @FpNodePresentation {
                    :>> typeLabel = "r";
                }
            }
            port _ {
                out value;
                @FpNodePresentation {
                    :>> typeLabel = "a";
                    :>> label = "";
                }
            }
        }
        part call {
            @FpNodePresentation {
                :>> typeLabel = "f a";
                :>> role = "function";
                :>> tooltip = "Apply f to the result: yields the next Reader, not yet run.";
            }
            port f {
                in value;
                @FpNodePresentation {
                    :>> typeLabel = "a ⟶ Reader r b";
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
                    :>> typeLabel = "Reader r b";
                    :>> label = "";
                }
            }
        }
        part run_next {
            @FpNodePresentation {
                :>> typeLabel = "(f a) r";
                :>> role = "function";
                :>> tooltip = "The Reader-specific join: run the Reader that f built with the SAME environment r — (f a) r.";
            }
            port m {
                in value;
                @FpNodePresentation {
                    :>> typeLabel = "Reader r b";
                }
            }
            port r {
                in value;
                @FpNodePresentation {
                    :>> typeLabel = "r";
                }
            }
            port _ {
                out value;
                @FpNodePresentation {
                    :>> typeLabel = "b";
                    :>> label = "";
                }
            }
        }

        connection connect ma to run_ma.m { @FpEdgePresentation { :>> label = "captured"; } }
        connection connect r to run_ma.r { @FpEdgePresentation { :>> label = "env r"; } }
        connection connect run_ma._ to call.a { @FpEdgePresentation { :>> label = "result"; } }
        connection connect f to call.f { @FpEdgePresentation { :>> label = "captured"; } }
        connection connect call._ to run_next.m { @FpEdgePresentation { :>> label = "next Reader"; } }
        connection connect r to run_next.r { @FpEdgePresentation { :>> label = "same r"; } }
        connection connect run_next._ to result;
    }

    view diagram : FpIbdView {
        @FpViewPresentation {
            :>> name = "bind";
        }
        doc /*bind :: Reader r a ⟶ (a ⟶ Reader r b) ⟶ Reader r b — inside bind: the same environment r is supplied to both computations — also called: flatMap, >>=*/
        expose bound;
        render fpIbdDiagram;
    }
}
