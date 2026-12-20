// SysML v2 — IO monad IBD: the recipe that bind returns
// (>>=) :: IO a ⟶ (a ⟶ IO b) ⟶ IO b      m >>= f = join (fmap f m)
//
// Generic shape: see docs/19-monad/monad-ibd.sysml. An IO value is a recipe, so the «block»
// frame is the recipe that bind returns, as the runtime executes it: its only boundary port is
// the result b it produces. The two things bind was applied to, ma and f, are fixed (captured)
// inside. Here fmap and join are fused into what IO actually does — a strict sequence of
// two executions:
//   • first the effects of ma happen, producing a
//   • only then is f a evaluated, and the recipe it returns is executed too
// Nothing runs while the recipe is merely being composed.

package IOSignature {
    private import FpDiagram::*;

    part def bound {
        port result {
            out value;
            @FpNodePresentation {
                :>> typeLabel = "b";
                :>> tooltip = "b — the result once the whole composed recipe has been executed by the runtime";
            }
        }

        part ma {
            @FpNodePresentation {
                :>> typeLabel = "IO a — captured";
                :>> role = "hof";
                :>> tooltip = "ma : IO a — a description of a side-effectful computation. Nothing runs yet; fixed when bind was applied.";
            }
        }
        part f {
            @FpNodePresentation {
                :>> typeLabel = "a ⟶ IO b — captured";
                :>> role = "hof";
                :>> tooltip = "f : a ⟶ IO b — user code; given the result of running ma, returns the next IO action; fixed when bind was applied";
            }
        }

        part run_ma {
            @FpNodePresentation {
                :>> typeLabel = "execute ma";
                :>> role = "function";
                :>> tooltip = "Execute the first recipe: its side effects happen now, producing a.";
            }
            port _ {
                in value;
                @FpNodePresentation {
                    :>> typeLabel = "IO a";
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
        part call {
            @FpNodePresentation {
                :>> typeLabel = "f a";
                :>> role = "function";
                :>> tooltip = "Apply f to the result: yields the next recipe, not yet executed. The choice of the next effect can depend on a.";
            }
            port f {
                in value;
                @FpNodePresentation {
                    :>> typeLabel = "a ⟶ IO b";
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
                    :>> typeLabel = "IO b";
                    :>> label = "";
                }
            }
        }
        part run_next {
            @FpNodePresentation {
                :>> typeLabel = "execute (f a)";
                :>> role = "function";
                :>> tooltip = "The IO-specific join: execute the recipe f built. Its effects happen strictly after those of ma — order of effects = order of binds.";
            }
            port _ {
                in value;
                @FpNodePresentation {
                    :>> typeLabel = "IO b";
                    :>> label = "";
                }
            }
            port result {
                out value;
                @FpNodePresentation {
                    :>> typeLabel = "b";
                    :>> label = "";
                }
            }
        }

        connection connect ma to run_ma._ { @FpEdgePresentation { :>> label = "captured"; } }
        connection connect run_ma.result to call.a { @FpEdgePresentation { :>> label = "effects done, result a"; } }
        connection connect f to call.f { @FpEdgePresentation { :>> label = "captured"; } }
        connection connect call._ to run_next._ { @FpEdgePresentation { :>> label = "next recipe"; } }
        connection connect run_next.result to result;
    }

    view diagram : FpIbdView {
        @FpViewPresentation {
            :>> name = "bind";
        }
        doc /*bind :: IO a ⟶ (a ⟶ IO b) ⟶ IO b — inside bind: execute ma, feed its result to f, then execute the recipe f returns — also called: .then (Promises), >>=*/
        expose bound;
        render fpIbdDiagram;
    }
}
