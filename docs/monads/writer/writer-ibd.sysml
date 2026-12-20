// SysML v2 — Writer monad IBD: inside bind
// (>>=) :: (a, w1) ⟶ (a ⟶ (b, w2)) ⟶ (b, w1<>w2)      m >>= f = join (fmap f m)
//
// Generic shape: see docs/19-monad/monad-ibd.sysml. Here fmap and join are fused into
// what Writer actually does — the value and the log travel on separate wires:
//   • the value a goes into f; the first log w1 bypasses f entirely
//   • f returns a new result b with its own log w2
//   • the logs are merged with the monoid append w1 <> w2 (first step first)

package WriterSignature {
    private import FpDiagram::*;

    part def 'bind' {
        port ma {
            in value;
            @FpNodePresentation {
                :>> typeLabel = "(a, w1)";
                :>> tooltip = "(a, w1) — a result value a paired with a log fragment w1";
            }
        }
        port f {
            in value;
            @FpNodePresentation {
                :>> typeLabel = "a ⟶ (b, w2)";
                :>> tooltip = "f : a ⟶ (b, w2) — user code; given a, produces result b alongside a new log fragment w2";
            }
        }
        port mb {
            out value;
            @FpNodePresentation {
                :>> typeLabel = "(b, w1<>w2)";
                :>> tooltip = "(b, w1<>w2) — result b with the complete log";
            }
        }

        part split {
            @FpNodePresentation {
                :>> typeLabel = "(a, w1)";
                :>> role = "function";
                :>> tooltip = "Take the pair apart: the value a is for f, the log w1 is set aside.";
            }
            port _ {
                in value;
                @FpNodePresentation {
                    :>> typeLabel = "(a, w1)";
                    :>> label = "";
                }
            }
            port a {
                out value;
                @FpNodePresentation {
                    :>> typeLabel = "a";
                }
            }
            port w1 {
                out value;
                @FpNodePresentation {
                    :>> typeLabel = "w1";
                }
            }
        }
        part call {
            @FpNodePresentation {
                :>> typeLabel = "f a";
                :>> role = "function";
                :>> tooltip = "Apply f to the value only — it never sees the earlier log.";
            }
            port f {
                in value;
                @FpNodePresentation {
                    :>> typeLabel = "a ⟶ (b, w2)";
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
                    :>> typeLabel = "(b, w2)";
                    :>> label = "";
                }
            }
        }
        part combine {
            @FpNodePresentation {
                :>> typeLabel = "(b, w1 <> w2)";
                :>> role = "function";
                :>> tooltip = "The Writer-specific join: keep b, append the logs in execution order — w1 <> w2 (Monoid append, e.g. list concatenation).";
            }
            port w1 {
                in value;
                @FpNodePresentation {
                    :>> typeLabel = "w1";
                }
            }
            port r {
                in value;
                @FpNodePresentation {
                    :>> typeLabel = "(b, w2)";
                }
            }
            port _ {
                out value;
                @FpNodePresentation {
                    :>> typeLabel = "(b, w1<>w2)";
                    :>> label = "";
                }
            }
        }

        connection connect ma to split._ { @FpEdgePresentation { :>> label = "wrapped"; } }
        connection connect f to call.f { @FpEdgePresentation { :>> label = "user code"; } }
        connection connect split.a to call.a { @FpEdgePresentation { :>> label = "value"; } }
        connection connect split.w1 to combine.w1 { @FpEdgePresentation { :>> label = "log bypasses f"; } }
        connection connect call._ to combine.r { @FpEdgePresentation { :>> label = "result + new log"; } }
        connection connect combine._ to mb;
    }

    view diagram : FpIbdView {
        @FpViewPresentation {
            :>> name = "bind";
        }
        doc /*bind :: (a, w1) ⟶ (a ⟶ (b, w2)) ⟶ (b, w1<>w2) — inside bind: the value goes to f; the two logs bypass it and are appended — also called: flatMap, >>=*/
        expose 'bind';
        render fpIbdDiagram;
    }
}
