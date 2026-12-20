// SysML v2 — List monad IBD: inside bind
// (>>=) :: List a ⟶ (a ⟶ List b) ⟶ List b      m >>= f = join (fmap f m)
//
// Generic shape: see docs/19-monad/monad-ibd.sysml. Here fmap and join are fused into
// what List actually does — a fan-out, then a fan-in:
//   • each element a_i of the input list is fed to f separately (0, 1 or n calls)
//   • every call returns a whole List b; concat joins them, in order, into one list
// Contrast Maybe, where f is called at most once.

package ListSignature {
    private import FpDiagram::*;

    part def 'bind' {
        port ma {
            in value;
            @FpNodePresentation {
                :>> typeLabel = "List a";
                :>> tooltip = "List a — zero or more possible values. An empty list means f is never called.";
            }
        }
        port f {
            in value;
            @FpNodePresentation {
                :>> typeLabel = "a ⟶ List b";
                :>> tooltip = "f : a ⟶ List b — user code; each call may return zero, one, or many results";
            }
        }
        port mb {
            out value;
            @FpNodePresentation {
                :>> typeLabel = "List b";
                :>> tooltip = "List b — all branches expanded and flattened into a single list";
            }
        }

        part each {
            @FpNodePresentation {
                :>> typeLabel = "elements of ma";
                :>> role = "function";
                :>> tooltip = "Fan-out: emits the elements one at a time. [a1, a2, a3] produces three separate a tokens; [] produces none.";
            }
            port _ {
                in value;
                @FpNodePresentation {
                    :>> typeLabel = "List a";
                    :>> label = "";
                }
            }
            port a_i {
                out value;
                @FpNodePresentation {
                    :>> typeLabel = "a";
                }
            }
        }
        part call {
            @FpNodePresentation {
                :>> typeLabel = "f a_i";
                :>> role = "function";
                :>> tooltip = "Applied once per element: f(a1), f(a2), f(a3), …\nEach call returns its own List b.";
            }
            port f {
                in value;
                @FpNodePresentation {
                    :>> typeLabel = "a ⟶ List b";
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
                    :>> typeLabel = "List b";
                    :>> label = "";
                }
            }
        }
        part flatten {
            @FpNodePresentation {
                :>> typeLabel = "concat";
                :>> role = "function";
                :>> tooltip = "Fan-in: f(a1) ++ f(a2) ++ f(a3) — the per-element lists are concatenated in order. This is the List-specific join.";
            }
            port _ {
                in value;
                @FpNodePresentation {
                    :>> typeLabel = "List b";
                    :>> label = "";
                }
            }
            port result {
                out value;
                @FpNodePresentation {
                    :>> typeLabel = "List b";
                    :>> label = "";
                }
            }
        }

        connection connect ma to each._ { @FpEdgePresentation { :>> label = "wrapped"; } }
        connection connect f to call.f { @FpEdgePresentation { :>> label = "user code"; } }
        connection connect each.a_i to call.a { @FpEdgePresentation { :>> label = "once per element"; } }
        connection connect call._ to flatten._ { @FpEdgePresentation { :>> label = "a List b per element"; } }
        connection connect flatten.result to mb;
    }

    view diagram : FpIbdView {
        @FpViewPresentation {
            :>> name = "bind";
        }
        doc /*bind :: List a ⟶ (a ⟶ List b) ⟶ List b — inside bind: f is applied to every element and the resulting lists are concatenated — also called: flatMap, concatMap, SelectMany, List.collect, >>=*/
        expose 'bind';
        render fpIbdDiagram;
    }
}
