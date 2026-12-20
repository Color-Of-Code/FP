// SysML v2 — transformer IBD: what happens inside bind of ExceptT e m
// (>>=) :: ExceptT e m a ⟶ (a ⟶ ExceptT e m b) ⟶ ExceptT e m b
//
// Reading guide:
//   • the «block» frame is bind of the transformer; its boundary ports are the same call
//     interface as any monad's bind: ma and f in, mb out
//   • an ExceptT e m a is just an m (Either e a) — the transformer does not run anything
//     itself: it hands the sequencing to the bind of the monad m BELOW it
//   • the continuation given to m's bind is where ExceptT's own effect lives: a Left
//     short-circuits (m returns the error, f is skipped), a Right runs f a
//   • that is the whole trick of a transformer stack: every layer's bind is built on the
//     layer underneath; the chain of layers is a chain of these blocks

package TransformerSignature {
    private import FpDiagram::*;

    part def 'bind' {
        port ma {
            in value;
            @FpNodePresentation {
                :>> typeLabel = "ExceptT e m a";
                :>> tooltip = "ExceptT e m a ≅ m (Either e a) — an m-computation that may fail with e";
            }
        }
        port f {
            in value;
            @FpNodePresentation {
                :>> typeLabel = "a ⟶ ExceptT e m b";
                :>> tooltip = "f : a ⟶ ExceptT e m b — user code; may itself fail";
            }
        }
        port mb {
            out value;
            @FpNodePresentation {
                :>> typeLabel = "ExceptT e m b";
                :>> tooltip = "ExceptT e m b — the composed computation";
            }
        }

        part unwrap {
            @FpNodePresentation {
                :>> typeLabel = "runExceptT";
                :>> role = "function";
                :>> tooltip = "runExceptT: look through the newtype at the m (Either e a) it wraps.";
            }
            port _ {
                in value;
                @FpNodePresentation {
                    :>> typeLabel = "ExceptT e m a";
                    :>> label = "";
                }
            }
            port result {
                out value;
                @FpNodePresentation {
                    :>> typeLabel = "m (Either e a)";
                    :>> label = "";
                }
            }
        }
        part next {
            @FpNodePresentation {
                :>> typeLabel = "λr → case r of …";
                :>> role = "function";
                :>> tooltip = "Build the continuation for m's bind.\n\\r -> case r of\n  Left e  -> return (Left e)   -- short-circuit: f is skipped\n  Right a -> runExceptT (f a)  -- run the next step";
            }
            port f {
                in value;
                @FpNodePresentation {
                    :>> typeLabel = "a ⟶ ExceptT e m b";
                }
            }
            port _ {
                out value;
                @FpNodePresentation {
                    :>> typeLabel = "Either e a ⟶ m (Either e b)";
                    :>> label = "";
                }
            }
        }
        part bind_m {
            @FpNodePresentation {
                :>> typeLabel = ">>= of m";
                :>> role = "function";
                :>> tooltip = "The bind of the monad m underneath — the layer below does the actual sequencing (IO runs effects in order, Writer appends logs, State threads state, …).";
            }
            port m {
                in value;
                @FpNodePresentation {
                    :>> typeLabel = "m (Either e a)";
                }
            }
            port k {
                in value;
                @FpNodePresentation {
                    :>> typeLabel = "Either e a ⟶ m (Either e b)";
                }
            }
            port _ {
                out value;
                @FpNodePresentation {
                    :>> typeLabel = "m (Either e b)";
                    :>> label = "";
                }
            }
        }
        part wrap {
            @FpNodePresentation {
                :>> typeLabel = "ExceptT";
                :>> role = "function";
                :>> tooltip = "ExceptT: put the newtype back around the result.";
            }
            port _ {
                in value;
                @FpNodePresentation {
                    :>> typeLabel = "m (Either e b)";
                    :>> label = "";
                }
            }
            port result {
                out value;
                @FpNodePresentation {
                    :>> typeLabel = "ExceptT e m b";
                    :>> label = "";
                }
            }
        }

        connection connect ma to unwrap._ { @FpEdgePresentation { :>> label = "wrapped"; } }
        connection connect f to next.f { @FpEdgePresentation { :>> label = "user code"; } }
        connection connect unwrap.result to bind_m.m { @FpEdgePresentation { :>> label = "inner computation"; } }
        connection connect next._ to bind_m.k { @FpEdgePresentation { :>> label = "continuation"; } }
        connection connect bind_m._ to wrap._ { @FpEdgePresentation { :>> label = "composed in m"; } }
        connection connect wrap.result    to mb;
    }

    view diagram : FpIbdView {
        @FpViewPresentation {
            :>> name = "bind (ExceptT)";
        }
        doc /*bind :: ExceptT e m a ⟶ (a ⟶ ExceptT e m b) ⟶ ExceptT e m b — inside bind: the layer's continuation is sequenced by the bind of the monad m below*/
        expose 'bind';
        render fpIbdDiagram;
    }
}
