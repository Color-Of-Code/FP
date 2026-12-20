// SysML v2 — Parser bind: implementation activity
// Like State (threads remaining input) + Maybe (short-circuits on Nothing).
// Success: run p(input) → (a, rest); thread rest into f(a)(rest).
// Failure: p returns Nothing → f is skipped, Nothing propagates (like Maybe bind).

package ParserBindImpl {
    private import FpDiagram::*;

    action def RunPA {
        in  pa {  // String ⟶ Maybe (a, String)
            @FpNodePresentation {
                :>> typeLabel = "Parser a";
            }
        }
        in  input : String;
        out a_val : a;           // success: parsed value
        out rest  : String;      // success: unconsumed input
        out fail  : Nothing;     // failure: input not consumed
    }

    action def ApplyF {
        in  a_val : a;
        in  f {
            @FpNodePresentation {
                :>> typeLabel = "a ⟶ Parser b";
            }
        }
        out pb {
            @FpNodePresentation {
                :>> typeLabel = "Parser b";
            }
        }
    }

    action def RunPB {
        in  pb {
            @FpNodePresentation {
                :>> typeLabel = "Parser b";
            }
        }
        in  rest  : String;      // remaining input from step 1 — NOT original input
        out b     : b;
        out rest2 : String;      // unconsumed input after both parsers
    }

    action def ParserBindProcess {
        // ── success path ───────────────────────────────────────────────────
        item pa {
            @FpNodePresentation {
                :>> label = "Parser a";
                :>> role = "type";
                :>> tooltip = "Parser a — a function String ⟶ Maybe (a, String): consumes a prefix, returns (a, rest) or Nothing";
            }
        }
        item f {
            @FpNodePresentation {
                :>> label = "a ⟶ Parser b";
                :>> role = "hof";
                :>> tooltip = "(a ⟶ Parser b) — the next parser, built from the parsed value a";
            }
        }
        item input   : String {           // full input string
            @FpNodePresentation {
                :>> role = "value";
                :>> tooltip = "String — the full input. pa consumes a prefix; rest is passed forward (like State monad).";
            }
        }
        action run_pa  : RunPA {
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = "Run pa(input): on success produces (a, rest); on failure produces Nothing";
            }
        }
        item a_val   : a {                // parsed value
            @FpNodePresentation {
                :>> role = "value";
                :>> tooltip = "a — the parsed value. Passed to f to build the next parser.";
            }
        }
        item rest    : String {           // remaining input after pa consumed its prefix
            @FpNodePresentation {
                :>> role = "value";
                :>> tooltip = "String — unconsumed input after pa ran. Flows to run_pb (not input). This is the State-like threading.";
            }
        }
        action apply_f : ApplyF {
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = "Apply f(a): build Parser b from the parsed value a";
            }
        }
        item pb {
            @FpNodePresentation {
                :>> label = "Parser b";
                :>> role = "type";
                :>> tooltip = "Parser b — the second parser";
            }
        }
        action run_pb  : RunPB {
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = "Run pb(rest): parse b from the REMAINING input, not from the original input";
            }
        }
        item b       : b {
            @FpNodePresentation {
                :>> role = "value";
                :>> tooltip = "b — the final parsed value";
            }
        }
        item rest2   : String {           // remaining after both parsers
            @FpNodePresentation {
                :>> role = "value";
                :>> tooltip = "String — input still unconsumed after both parsers ran";
            }
        }

        // ── failure path ───────────────────────────────────────────────────
        item fail_in  : Nothing {         // pa returned Nothing
            @FpNodePresentation {
                :>> role = "type";
                :>> tooltip = "Nothing — pa failed. No (a, rest) was produced.";
            }
        }
        item fail_out : Nothing {         // propagated — f never called
            @FpNodePresentation {
                :>> role = "type";
                :>> tooltip = "Nothing — propagated unchanged. f is never called. (Same short-circuit as Maybe bind.)";
            }
        }

        // success path flows
        flow from pa      to run_pa;
        flow from input   to run_pa;
        flow from run_pa  to a_val;
        flow from run_pa  to rest;         // remaining input threaded to next parser
        flow from a_val   to apply_f;
        flow from f       to apply_f;
        flow from apply_f to pb;
        flow from pb      to run_pb;
        flow from rest    to run_pb;       // rest (not input!) flows to second parser
        flow from run_pb  to b;
        flow from run_pb  to rest2;

        // failure path: Nothing propagates unchanged — f is never called
        flow from fail_in to fail_out : "f skipped";

        succession run_pa then apply_f;
        succession apply_f then run_pb;
    }
    view diagram : FpActivityView {
        @FpViewPresentation {
            :>> name = "bind";
        }
        doc /*Parser bind: thread rest to f(a)  |  Nothing → Nothing  (f skipped) — also called: flatMap, Bind, >>=*/
        expose ParserBindProcess;
        render fpActivityDiagram;
    }
}

