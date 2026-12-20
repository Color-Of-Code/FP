// SysML v2 — Maybe monad IBD: inside bind
// (>>=) :: Maybe a ⟶ (a ⟶ Maybe b) ⟶ Maybe b      m >>= f = join (fmap f m)
//
// Generic shape: see docs/19-monad/monad-ibd.sysml. Here fmap and join are fused into
// what Maybe actually does — a case split with two exits:
//   • Just a  → a goes into f, whose result is the answer
//   • Nothing → f is never reached; Nothing is returned as-is
// Contrast List, where f is called once per element and the results are concatenated.

package MaybeSignature {
    private import FpDiagram::*;

    part def 'bind' {
        port in  ma {
            @FpNodePresentation {
                :>> typeLabel = "Maybe a";
                :>> tooltip = "Maybe a — Just a (has a value) or Nothing (absent)";
            }
        }
        port in  f {
            @FpNodePresentation {
                :>> typeLabel = "a ⟶ Maybe b";
                :>> tooltip = "f : a ⟶ Maybe b — user code; may itself return Nothing";
            }
        }
        port out mb {
            @FpNodePresentation {
                :>> typeLabel = "Maybe b";
                :>> tooltip = "Maybe b — Just b (every step succeeded) or Nothing (first failure propagated)";
            }
        }

        part match {
            @FpNodePresentation {
                :>> typeLabel = "case ma of";
                :>> role = "function";
                :>> tooltip = "Pattern match on the constructor.\nJust a  → the payload a leaves through 'just'\nNothing → the 'nothing' exit fires; there is no a to pass on";
            }
            port in  _ {
                @FpNodePresentation {
                    :>> typeLabel = "Maybe a";
                    :>> label = "";
                }
            }
            port out just {
                @FpNodePresentation {
                    :>> typeLabel = "a";
                }
            }
            port out nothing {
                @FpNodePresentation {
                    :>> typeLabel = "Nothing";
                }
            }
        }
        part call {
            @FpNodePresentation {
                :>> typeLabel = "f a";
                :>> role = "function";
                :>> tooltip = "Apply f to the payload. Only reachable on the Just path — on Nothing, f is never called.";
            }
            port in  f {
                @FpNodePresentation {
                    :>> typeLabel = "a ⟶ Maybe b";
                }
            }
            port in  a {
                @FpNodePresentation {
                    :>> typeLabel = "a";
                }
            }
            port out _ {
                @FpNodePresentation {
                    :>> typeLabel = "Maybe b";
                    :>> label = "";
                }
            }
        }
        part skip {
            @FpNodePresentation {
                :>> typeLabel = "Nothing";
                :>> role = "function";
                :>> tooltip = "Short-circuit: the absence is returned unchanged, retyped as Maybe b.";
            }
            port in  _ {
                @FpNodePresentation {
                    :>> typeLabel = "Nothing";
                    :>> label = "";
                }
            }
            port out _ {
                @FpNodePresentation {
                    :>> typeLabel = "Maybe b";
                    :>> label = "";
                }
            }
        }

        connection connect ma            to match._ : "wrapped";
        connection connect f             to call.f : "user code";
        connection connect match.just    to call.a : "payload";
        connection connect match.nothing to skip._ : "f skipped";
        connection connect call._        to mb;
        connection connect skip._        to mb;
    }

    view diagram : FpIbdView {
        @FpViewPresentation {
            :>> name = "bind";
        }
        doc /*bind :: Maybe a ⟶ (a ⟶ Maybe b) ⟶ Maybe b — inside bind: Just passes its payload to f; Nothing skips f — also called: flatMap, andThen / and_then, SelectMany, chain, >>=*/
        expose 'bind';
        render fpIbdDiagram;
    }
}
