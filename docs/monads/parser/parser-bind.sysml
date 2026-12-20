// SysML v2 — Parser bind: implementation activity
// Like State (threads remaining input) + Maybe (short-circuits on Nothing).
// Success: run p(input) → (a, rest); thread rest into f(a)(rest).
// Failure: p returns Nothing → f is skipped, Nothing propagates (like Maybe bind).

package ParserBindImpl {
    private import FpDiagram::*;

    item def Nothing;
    item def String;
    item def a;
    item def b;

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
            out value;
            @FpNodePresentation {
                :>> label = "Parser a";
                :>> role = "type";
                :>> tooltip = "Parser a — a function String ⟶ Maybe (a, String): consumes a prefix, returns (a, rest) or Nothing";
            }
        }
        item f {
            out value;
            @FpNodePresentation {
                :>> label = "a ⟶ Parser b";
                :>> role = "hof";
                :>> tooltip = "(a ⟶ Parser b) — the next parser, built from the parsed value a";
            }
        }
        item input   : String {           // full input string
            out value : String;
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
            inout value : a;
            @FpNodePresentation {
                :>> role = "value";
                :>> tooltip = "a — the parsed value. Passed to f to build the next parser.";
            }
        }
        item rest    : String {           // remaining input after pa consumed its prefix
            inout value : String;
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
            inout value;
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
            in value : b;
            @FpNodePresentation {
                :>> role = "value";
                :>> tooltip = "b — the final parsed value";
            }
        }
        item rest2   : String {           // remaining after both parsers
            in value : String;
            @FpNodePresentation {
                :>> role = "value";
                :>> tooltip = "String — input still unconsumed after both parsers ran";
            }
        }

        // ── failure path ───────────────────────────────────────────────────
        item fail_in  : Nothing {         // pa returned Nothing
            out value : Nothing;
            @FpNodePresentation {
                :>> role = "type";
                :>> tooltip = "Nothing — pa failed. No (a, rest) was produced.";
            }
        }
        item fail_out : Nothing {         // propagated — f never called
            in value : Nothing;
            @FpNodePresentation {
                :>> role = "type";
                :>> tooltip = "Nothing — propagated unchanged. f is never called. (Same short-circuit as Maybe bind.)";
            }
        }

        // success path flows
        flow from pa.value to run_pa.pa;
        flow from input.value to run_pa.input;
        flow from run_pa.a_val to a_val.value;
        flow from run_pa.rest to rest.value;         // remaining input threaded to next parser
        flow from a_val.value to apply_f.a_val;
        flow from f.value to apply_f.f;
        flow from apply_f.pb to pb.value;
        flow from pb.value to run_pb.pb;
        flow from rest.value to run_pb.rest;       // rest (not input!) flows to second parser
        flow from run_pb.b to b.value;
        flow from run_pb.rest2 to rest2.value;

        // failure path: Nothing propagates unchanged — f is never called
        flow from fail_in.value to fail_out.value { @FpEdgePresentation { :>> label = "f skipped"; } }

        first run_pa then apply_f;
        first apply_f then run_pb;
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

