// SysML v2 — Parser pure: implementation activity
// pure :: a ⟶ Parser a   ≡   pure a = \input -> Just (a, input)
//
// Build a parser that succeeds without consuming any input. The unparsed
// remainder is returned unchanged together with the lifted value a.
// This is the identity parser: it matches the empty string.

package ParserPureImpl {
    private import FpDiagram::*;

    item def a;

    action def NullParse {
        in  a  : a;
        out pa {   // = \input -> Just (a, input)
            @FpNodePresentation {
                :>> typeLabel = "Parser a";
            }
        }
    }

    action def ParserPureProcess {
        item a0   : a {
            out value : a;
            @FpNodePresentation {
                :>> role = "value";
                :>> tooltip = "a0 — any plain value.";
            }
        }
        action wrap : NullParse {
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = "NullParse: build the parser \\input -> Just (a0, input). Always succeeds; remainder = input.";
            }
        }
        item pa {
            in value;
            @FpNodePresentation {
                :>> label = "Parser a";
                :>> role = "type";
                :>> tooltip = "Parser a — a parser that matches the empty prefix. Combined with bind, it threads the same remainder forward.";
            }
        }

        flow from a0.value to wrap.a;
        flow from wrap.pa to pa.value { @FpEdgePresentation { :>> label = "\\input -> Just (a0, input)"; } }
    }
    view diagram : FpActivityView {
        @FpViewPresentation {
            :>> name = "pure";
        }
        doc /*pure :: a ⟶ Parser a   (succeed with a0, consume nothing) — also called: return, succeed*/
        expose ParserPureProcess;
        render fpActivityDiagram;
    }
}

