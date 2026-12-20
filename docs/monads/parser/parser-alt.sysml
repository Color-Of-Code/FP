// SysML v2 — Parser alt (<|>): implementation activity
// (<|>) :: Parser a ⟶ Parser a ⟶ Parser a
//
// Try parser p1 on the input.  If it succeeds, return its result.  If it
// fails (without consuming input, by convention), back-track and try p2.
// Provides ordered choice — the canonical way to express grammar
// alternatives.

package ParserAltImpl {
    private import FpDiagram::*;

    action def Alt {
        in  p1 {
            @FpNodePresentation {
                :>> typeLabel = "Parser a";
            }
        }
        in  p2 {
            @FpNodePresentation {
                :>> typeLabel = "Parser a";
            }
        }
        out pr {
            @FpNodePresentation {
                :>> typeLabel = "Parser a";
            }
        }
    }

    action def ParserAltProcess {
        item p1 {
            out value;
            @FpNodePresentation {
                :>> label = "Parser a";
                :>> role = "value";
                :>> tooltip = "p1 : Parser a — primary alternative.  If it succeeds (or consumes input then fails, depending on the parser library), its result wins.";
            }
        }
        item p2 {
            out value;
            @FpNodePresentation {
                :>> label = "Parser a";
                :>> role = "value";
                :>> tooltip = "p2 : Parser a — fallback alternative.  Tried only when p1 fails without commitment.";
            }
        }
        action alt : Alt {
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = "Alt: build \\input -> case p1 input of Just r -> Just r; Nothing -> p2 input.";
            }
        }
        item pr {
            in value;
            @FpNodePresentation {
                :>> label = "Parser a";
                :>> role = "type";
                :>> tooltip = "Parser a — combined parser that succeeds whenever either branch succeeds.  Used to encode grammar disjunction (rule = a | b).";
            }
        }

        flow from p1.value to alt.p1;
        flow from p2.value to alt.p2;
        flow from alt.pr to pr.value { @FpEdgePresentation { :>> label = "run p1; on failure, run p2"; } }
    }
    view diagram : FpActivityView {
        @FpViewPresentation {
            :>> name = "alt";
        }
        doc /*(<|>) :: Parser a ⟶ Parser a ⟶ Parser a   (ordered choice; try p1, on failure try p2) — also called: alt, choice, orElse*/
        expose ParserAltProcess;
        render fpActivityDiagram;
    }
}

