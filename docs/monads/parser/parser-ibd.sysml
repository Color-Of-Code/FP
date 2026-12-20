// SysML v2 — Parser monad IBD: the Parser that bind returns
// (>>=) :: Parser a ⟶ (a ⟶ Parser b) ⟶ Parser b      m >>= f = join (fmap f m)
//
// Generic shape: see docs/19-monad/monad-ibd.sysml. Parser b = String ⟶ Maybe (b, String), so
// the «block» frame is the parser that bind returns: its boundary ports are its call
// interface — the text in, the outcome out. The two things bind was applied to, ma and f, are
// fixed (captured) inside. Here fmap and join are fused into State threading plus Maybe failure:
//   • the first parser consumes a prefix and returns a plus the unconsumed rest
//   • the parser f builds runs on that rest — not on the original text
//   • if the first parser fails, f is never reached and Nothing is returned

package ParserSignature {
    private import FpDiagram::*;

    part def bound {
        port text {
            in value;
            @FpNodePresentation {
                :>> typeLabel = "String";
                :>> tooltip = "The text to parse, supplied each time the parser is run";
            }
        }
        port result {
            out value;
            @FpNodePresentation {
                :>> typeLabel = "Maybe (b, String)";
                :>> tooltip = "Just (b, rest2) where rest2 is what f(a) didn't consume, or Nothing if either parser failed";
            }
        }

        part ma {
            @FpNodePresentation {
                :>> typeLabel = "Parser a — captured";
                :>> role = "hof";
                :>> tooltip = "ma : Parser a = String ⟶ Maybe (a, String) — succeeds with (a, rest) or fails with Nothing; fixed when bind was applied";
            }
        }
        part f {
            @FpNodePresentation {
                :>> typeLabel = "a ⟶ Parser b — captured";
                :>> role = "hof";
                :>> tooltip = "f : a ⟶ Parser b — user code; given parsed value a, constructs the next parser; fixed when bind was applied";
            }
        }

        part run_ma {
            @FpNodePresentation {
                :>> typeLabel = "ma text";
                :>> role = "function";
                :>> tooltip = "Run the first parser on the text: ma text.";
            }
            port p {
                in value;
                @FpNodePresentation {
                    :>> typeLabel = "Parser a";
                }
            }
            port s {
                in value;
                @FpNodePresentation {
                    :>> typeLabel = "String";
                }
            }
            port _ {
                out value;
                @FpNodePresentation {
                    :>> typeLabel = "Maybe (a, String)";
                    :>> label = "";
                }
            }
        }
        part match {
            @FpNodePresentation {
                :>> typeLabel = "case of";
                :>> role = "function";
                :>> tooltip = "Pattern match on the outcome.\nJust (a, rest) → value and unconsumed rest leave separately\nNothing        → the parse failed";
            }
            port _ {
                in value;
                @FpNodePresentation {
                    :>> typeLabel = "Maybe (a, String)";
                    :>> label = "";
                }
            }
            port a {
                out value;
                @FpNodePresentation {
                    :>> typeLabel = "a";
                }
            }
            port rest {
                out value;
                @FpNodePresentation {
                    :>> typeLabel = "String";
                }
            }
            port nothing {
                out value;
                @FpNodePresentation {
                    :>> typeLabel = "Nothing";
                }
            }
        }
        part call {
            @FpNodePresentation {
                :>> typeLabel = "f a";
                :>> role = "function";
                :>> tooltip = "Apply f to the parsed value: yields the next parser, not yet run.";
            }
            port f {
                in value;
                @FpNodePresentation {
                    :>> typeLabel = "a ⟶ Parser b";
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
                    :>> typeLabel = "Parser b";
                    :>> label = "";
                }
            }
        }
        part run_next {
            @FpNodePresentation {
                :>> typeLabel = "(f a) rest";
                :>> role = "function";
                :>> tooltip = "Run the next parser on the remainder: (f a) rest. This is the threading step of the join.";
            }
            port p {
                in value;
                @FpNodePresentation {
                    :>> typeLabel = "Parser b";
                }
            }
            port s {
                in value;
                @FpNodePresentation {
                    :>> typeLabel = "String";
                }
            }
            port _ {
                out value;
                @FpNodePresentation {
                    :>> typeLabel = "Maybe (b, String)";
                    :>> label = "";
                }
            }
        }
        part fail {
            @FpNodePresentation {
                :>> typeLabel = "Nothing";
                :>> role = "function";
                :>> tooltip = "Short-circuit: failure is propagated, f is skipped.";
            }
            port _ {
                in value;
                @FpNodePresentation {
                    :>> typeLabel = "Nothing";
                    :>> label = "";
                }
            }
            port result {
                out value;
                @FpNodePresentation {
                    :>> typeLabel = "Maybe (b, String)";
                    :>> label = "";
                }
            }
        }

        connection connect ma to run_ma.p { @FpEdgePresentation { :>> label = "captured"; } }
        connection connect text to run_ma.s { @FpEdgePresentation { :>> label = "text"; } }
        connection connect run_ma._ to match._ { @FpEdgePresentation { :>> label = "outcome"; } }
        connection connect match.a to call.a { @FpEdgePresentation { :>> label = "parsed value"; } }
        connection connect f to call.f { @FpEdgePresentation { :>> label = "captured"; } }
        connection connect call._ to run_next.p { @FpEdgePresentation { :>> label = "next parser"; } }
        connection connect match.rest to run_next.s { @FpEdgePresentation { :>> label = "rest threaded"; } }
        connection connect match.nothing to fail._ { @FpEdgePresentation { :>> label = "f skipped"; } }
        connection connect run_next._    to result;
        connection connect fail.result        to result;
    }

    view diagram : FpIbdView {
        @FpViewPresentation {
            :>> name = "bind";
        }
        doc /*bind :: Parser a ⟶ (a ⟶ Parser b) ⟶ Parser b — inside bind: the unconsumed rest is threaded into the next parser; failure skips it — also called: flatMap, Bind, >>=*/
        expose bound;
        render fpIbdDiagram;
    }
}
