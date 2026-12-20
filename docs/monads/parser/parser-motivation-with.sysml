// SysML v2 — Parser motivation: WITH the Parser monad (bind + pure)
//
// A Parser is roughly  String → Maybe (a, String).  The producing
// functions DO NOT COMPOSE naturally:
//   digit    : Parser Char            (≡ String → Maybe (Char, String))
//   letter   : Parser Char
//   pair     : Char → Char → (Char, Char)   ← takes plain values
//
// Two combinators do all the work:
//   pure  : a → Parser a                            — succeed with a, consume nothing
//   (>>=) : Parser a → (a → Parser b) → Parser b
//
// digit produces a Parser; bind threads the remaining input AND
// short-circuits a Nothing in any step.  pure lifts the final pair
// back into Parser without consuming any more input.

package ParserMotivationWith {
    private import FpDiagram::*;

    item def a;

    action def Digit {
        out _ {
            @FpNodePresentation {
                :>> typeLabel = "Parser Char";
                :>> label = "";
            }
        }
    }

    // pure : a → Parser a
    action def Pure {
        in  a : a;
        out _ {
            @FpNodePresentation {
                :>> typeLabel = "Parser a";
                :>> label = "";
            }
        }
    }

    // bind : Parser a → (a → Parser b) → Parser b
    action def Bind {
        in  ma {
            @FpNodePresentation {
                :>> typeLabel = "Parser a";
            }
        }
        in  f {
            @FpNodePresentation {
                :>> typeLabel = "a ⟶ Parser b";
            }
        }
        out _ {
            @FpNodePresentation {
                :>> typeLabel = "Parser b";
                :>> label = "";
            }
        }
    }

    action def DigitLetterWith {
        // entry: digit is itself a Parser (no input value)
        action digit       : Digit {
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = "digit : Parser Char — consumes one digit, leaves the rest of the string in its state.";
                :>> laneId = "monad";
                :>> laneLabel = "Parser monad";
                :>> laneOrder = "1";
                :>> laneMemberOrder = "0";
            }
        }

        // bind in letter as the next parser; the HOF captures d in scope
        // and runs letter — conceptually  λd. letter >>= λl. pure (d, l)
        item letterFn {
            out value;
            @FpNodePresentation {
                :>> label = "Char ⟶ Parser (Char, Char)";
                :>> role = "hof";
                :>> tooltip = "λd. letter >>= λl. pure (d, l). HOF argument — captures d and produces a Parser (Char, Char).";
                :>> laneId = "plain";
                :>> laneLabel = "Plain values & functions";
                :>> laneOrder = "0";
                :>> laneMemberOrder = "0";
            }
        }
        action bindLetter  : Bind {
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = ">>= : runs letter on the input that digit left behind. Failure in either step short-circuits.";
                :>> laneId = "monad";
                :>> laneLabel = "Parser monad";
                :>> laneOrder = "1";
                :>> laneMemberOrder = "1";
            }
        }

        // output
        item outResult {
            in value;
            @FpNodePresentation {
                :>> label = "(value, rest)";
                :>> role = "type";
                :>> tooltip = "runParser supplies the input string and returns (value, rest) — or Nothing if any step failed.";
                :>> laneId = "plain";
                :>> laneLabel = "Plain values & functions";
                :>> laneOrder = "0";
                :>> laneMemberOrder = "1";
            }
        }

        // main flow runs through the bind nodes
        flow from digit._ to bindLetter.ma { @FpEdgePresentation { :>> label = "Parser Char"; } }
        flow from bindLetter._ to outResult.value { @FpEdgePresentation { :>> label = "runParser"; } }

        // the parsing continuation is supplied as the f argument
        flow from letterFn.value to bindLetter.f;

        // ── Swimlanes ───────────────────────────────────────────────────────

    }
    view diagram : FpActivityView {
        @FpViewPresentation {
            :>> name = "digitLetter";
        }
        doc /*With pure + bind: bind threads the remaining input and short-circuits failure*/
        expose DigitLetterWith;
        render fpActivityDiagram;
    }
}

