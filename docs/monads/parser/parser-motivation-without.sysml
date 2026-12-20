// SysML v2 — Parser motivation: WITHOUT the Parser monad (bind)
//
// Each parser must accept the full remaining input and return both a
// value and the leftover string.  After every step the caller checks
// for null and forwards the leftover by hand.  Forgetting to use the
// fresh remainder is a silent bug that "still parses" but consumes
// the wrong characters.
//
// We use "Parser X" / "(X, String)" types here so the parallel with
// the with-monad diagram is visible: the type doesn't change — what
// differs is HOW the leftover-and-failure are handled (manual checks
// + manual rest-passing vs. automatic threading via bind).

package ParserMotivationWithout {
    private import FpDiagram::*;

    item def String;

    action def ParseDigit {
        in  input  : String;
        out _ {
            @FpNodePresentation {
                :>> typeLabel = "Maybe (Char, String)";
                :>> label = "";
            }
        }
    }

    action def ParseLetter {
        in  rest   : String;
        out _ {
            @FpNodePresentation {
                :>> typeLabel = "Maybe (Char, String)";
                :>> label = "";
            }
        }
    }

    action def DigitLetterWithout {
        // input
        item input : String {
            out value : String;
            @FpNodePresentation {
                :>> role = "value";
                :>> tooltip = "input : String — the full input string, threaded through the whole chain.";
            }
        }

        // two fallible parsers
        action parseDigit  : ParseDigit {
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = "parseDigit(input) → Maybe (Char, String). Returns the consumed character and the leftover, or Nothing.";
            }
        }
        action parseLetter : ParseLetter {
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = "parseLetter(rest1) → Maybe (Char, String). Must be called with the leftover from parseDigit, never the original input.";
            }
        }

        // one Nothing-guard per step
        decide check1 {
            in value;
            out absentValue;
            out presentValue;
            out hasValue : ScalarValues::Boolean;
            @FpNodePresentation {
                :>> label = "Nothing?";
                :>> tooltip = "Guard #1: pattern-matches Maybe (Char, String). Skip and you'll feed Nothing to parseLetter — type error or worse, silent bug.";
            }
        }
        decide check2 {
            in value;
            out absentValue;
            out presentValue;
            out hasValue : ScalarValues::Boolean;
            @FpNodePresentation {
                :>> label = "Nothing?";
                :>> tooltip = "Guard #2: same pattern repeated. Skip and you'll return garbage.";
            }
        }

        // all failure branches converge here
        merge failRail {
            inout value;
            @FpNodePresentation {
                :>> tooltip = "Any Nothing short-circuits the whole chain — both failure paths converge here.";
            }
        }

        // outputs
        item outResult {
            in value;
            @FpNodePresentation {
                :>> label = "((d, l), rest2)";
                :>> role = "type";
                :>> tooltip = "((d, l), rest2) — caller is responsible for unpacking the value and the remaining input.";
            }
        }
        item failed {
            in value;
            @FpNodePresentation {
                :>> label = "Nothing";
                :>> role = "type";
                :>> tooltip = "Nothing — a parse failure, indistinguishable from any other Nothing.";
            }
        }

        // happy path — leftover is unwrapped from the pair and threaded by hand
        flow from input.value to parseDigit.input;
        flow from parseDigit._ to check1.value { @FpEdgePresentation { :>> label = "Maybe (Char, String)"; } }
        flow check1ToFailRail from check1.absentValue to failRail.value { @FpEdgePresentation { :>> label = "Nothing"; } }
        first check1 if not check1.hasValue then check1ToFailRail;
        flow check1ToParseLetter from check1.presentValue to parseLetter.rest { @FpEdgePresentation { :>> label = "Just (d, rest1) — pass rest1"; } }
        first check1 if check1.hasValue then check1ToParseLetter;

        flow from parseLetter._ to check2.value { @FpEdgePresentation { :>> label = "Maybe (Char, String)"; } }
        flow check2ToFailRail from check2.absentValue to failRail.value { @FpEdgePresentation { :>> label = "Nothing"; } }
        first check2 if not check2.hasValue then check2ToFailRail;
        flow check2ToOutResult from check2.presentValue to outResult.value { @FpEdgePresentation { :>> label = "Just (l, rest2)"; } }
        first check2 if check2.hasValue then check2ToOutResult;

        flow from failRail.value to failed.value;
    }
    view diagram : FpActivityView {
        @FpViewPresentation {
            :>> name = "digitLetter";
        }
        doc /*Without bind: leftover threaded by hand; one Nothing guard per step*/
        expose DigitLetterWithout;
        render fpActivityDiagram;
    }
}

