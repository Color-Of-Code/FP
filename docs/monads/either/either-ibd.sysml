// SysML v2 — Either monad IBD: inside bind
// (>>=) :: Either e a ⟶ (a ⟶ Either e b) ⟶ Either e b      m >>= f = join (fmap f m)
//
// Generic shape: see docs/19-monad/monad-ibd.sysml. Same case split as Maybe — but the
// failure exit carries a value:
//   • Right a → a goes into f, whose result is the answer
//   • Left e  → f is never reached; the error e is returned unchanged

package EitherSignature {
    private import FpDiagram::*;

    part def 'bind' {
        port ma {
            in value;
            @FpNodePresentation {
                :>> typeLabel = "Either e a";
                :>> tooltip = "Either e a — Right a (carry a) or Left e (carry error e)";
            }
        }
        port f {
            in value;
            @FpNodePresentation {
                :>> typeLabel = "a ⟶ Either e b";
                :>> tooltip = "f : a ⟶ Either e b — user code; may itself return Left e";
            }
        }
        port mb {
            out value;
            @FpNodePresentation {
                :>> typeLabel = "Either e b";
                :>> tooltip = "Either e b — Right b (all steps succeeded) or Left e (first error propagated, unchanged)";
            }
        }

        part match {
            @FpNodePresentation {
                :>> typeLabel = "case ma of";
                :>> role = "function";
                :>> tooltip = "Pattern match on the constructor.\nRight a → the payload a leaves through 'right'\nLeft e  → the error e leaves through 'left'";
            }
            port _ {
                in value;
                @FpNodePresentation {
                    :>> typeLabel = "Either e a";
                    :>> label = "";
                }
            }
            port right {
                out value;
                @FpNodePresentation {
                    :>> typeLabel = "a";
                }
            }
            port left {
                out value;
                @FpNodePresentation {
                    :>> typeLabel = "e";
                }
            }
        }
        part call {
            @FpNodePresentation {
                :>> typeLabel = "f a";
                :>> role = "function";
                :>> tooltip = "Apply f to the payload. Only reachable on the Right path — on Left, f is never called.";
            }
            port f {
                in value;
                @FpNodePresentation {
                    :>> typeLabel = "a ⟶ Either e b";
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
                    :>> typeLabel = "Either e b";
                    :>> label = "";
                }
            }
        }
        part skip {
            @FpNodePresentation {
                :>> typeLabel = "Left e";
                :>> role = "function";
                :>> tooltip = "Short-circuit: the error value is rewrapped as Left e, unchanged — unlike Maybe, the reason is preserved.";
            }
            port e {
                in value;
                @FpNodePresentation {
                    :>> typeLabel = "e";
                }
            }
            port _ {
                out value;
                @FpNodePresentation {
                    :>> typeLabel = "Either e b";
                    :>> label = "";
                }
            }
        }

        connection connect ma to match._ { @FpEdgePresentation { :>> label = "wrapped"; } }
        connection connect f to call.f { @FpEdgePresentation { :>> label = "user code"; } }
        connection connect match.right to call.a { @FpEdgePresentation { :>> label = "payload"; } }
        connection connect match.left to skip.e { @FpEdgePresentation { :>> label = "error kept"; } }
        connection connect call._     to mb;
        connection connect skip._     to mb;
    }

    view diagram : FpIbdView {
        @FpViewPresentation {
            :>> name = "bind";
        }
        doc /*bind :: Either e a ⟶ (a ⟶ Either e b) ⟶ Either e b — inside bind: Right passes its payload to f; Left skips f and keeps its error — also called: andThen / and_then, Bind, flatMap, >>=*/
        expose 'bind';
        render fpIbdDiagram;
    }
}
