// SysML v2 — Either motivation: WITH the Either monad (bind + pure)
//
// The fallible functions DO NOT COMPOSE naturally:
//   parse    : String → Either e Parsed
//   validate : Parsed → Either e Valid     ← expects Parsed, not Either e Parsed
//   save     : Valid  → Either e Saved     ← expects Valid,  not Either e Valid
//
// Two combinators do all the work:
//   pure  : a → Either e a                          — lift a plain value
//   (>>=) : Either e a → (a → Either e b) → Either e b
//
// pure starts the chain by lifting the raw String into Either.  Every
// subsequent step is bind applied to an Either value and the next
// fallible function (passed in as an HOF argument).  All steps have
// the same shape; Left short-circuits the whole chain unchanged.

package EitherMotivationWith {
    private import FpDiagram::*;

    item def Parsed;
    item def String;
    item def Valid;
    item def a;

    action def Parse {
        in  raw    : String;
        out _ {
            @FpNodePresentation {
                :>> typeLabel = "Either e Parsed";
                :>> label = "";
            }
        }
    }

    action def Validate {
        in  parsed : Parsed;
        out _ {
            @FpNodePresentation {
                :>> typeLabel = "Either e Valid";
                :>> label = "";
            }
        }
    }

    action def Save {
        in  valid  : Valid;
        out _ {
            @FpNodePresentation {
                :>> typeLabel = "Either e Saved";
                :>> label = "";
            }
        }
    }

    // pure : a → Either e a
    action def Pure {
        in  a : a;
        out _ {
            @FpNodePresentation {
                :>> typeLabel = "Either e a";
                :>> label = "";
            }
        }
    }

    // bind : Either e a → (a → Either e b) → Either e b
    action def Bind {
        in  ma {
            @FpNodePresentation {
                :>> typeLabel = "Either e a";
            }
        }
        in  f {
            @FpNodePresentation {
                :>> typeLabel = "a ⟶ Either e b";
            }
        }
        out _ {
            @FpNodePresentation {
                :>> typeLabel = "Either e b";
                :>> label = "";
            }
        }
    }

    action def ParseValidateSaveWith {
        // input
        item raw          : String {
            out value : String;
            @FpNodePresentation {
                :>> role = "value";
                :>> tooltip = "Raw input — for example a request body or untrusted user data.";
                :>> laneId = "plain";
                :>> laneLabel = "Plain values & functions";
                :>> laneOrder = "0";
                :>> laneMemberOrder = "0";
            }
        }

        // lift the plain String into Either — entry point of the chain
        action pureRaw      : Pure {
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = "pure : String → Either e String. Lifts the plain value so the chain can start uniformly with bind.";
                :>> laneId = "monad";
                :>> laneLabel = "Either monad";
                :>> laneOrder = "1";
                :>> laneMemberOrder = "0";
            }
        }

        // each subsequent step is bind + a fallible function (HOF argument)
        item parseFn {
            out value;
            @FpNodePresentation {
                :>> label = "String ⟶ Either e Parsed";
                :>> role = "hof";
                :>> tooltip = "parse : String → Either e Parsed. HOF argument — its input is String, not Either e String, so it cannot sit on the main flow.";
                :>> laneId = "plain";
                :>> laneLabel = "Plain values & functions";
                :>> laneOrder = "0";
                :>> laneMemberOrder = "1";
            }
        }
        action bindParse    : Bind {
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = ">>= : takes Either e String and (String → Either e Parsed). Right-path runs parse; Left propagates.";
                :>> laneId = "monad";
                :>> laneLabel = "Either monad";
                :>> laneOrder = "1";
                :>> laneMemberOrder = "1";
            }
        }

        item validateFn {
            out value;
            @FpNodePresentation {
                :>> label = "Parsed ⟶ Either e Valid";
                :>> role = "hof";
                :>> tooltip = "validate : Parsed → Either e Valid. Same: supplied to bind as the continuation.";
                :>> laneId = "plain";
                :>> laneLabel = "Plain values & functions";
                :>> laneOrder = "0";
                :>> laneMemberOrder = "2";
            }
        }
        action bindValidate : Bind {
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = ">>= : takes Either e Parsed and (Parsed → Either e Valid). Same pattern.";
                :>> laneId = "monad";
                :>> laneLabel = "Either monad";
                :>> laneOrder = "1";
                :>> laneMemberOrder = "2";
            }
        }

        item saveFn {
            out value;
            @FpNodePresentation {
                :>> label = "Valid ⟶ Either e Saved";
                :>> role = "hof";
                :>> tooltip = "save : Valid → Either e Saved. Same: supplied to bind as the continuation.";
                :>> laneId = "plain";
                :>> laneLabel = "Plain values & functions";
                :>> laneOrder = "0";
                :>> laneMemberOrder = "3";
            }
        }
        action bindSave     : Bind {
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = ">>= : takes Either e Valid and (Valid → Either e Saved). Same pattern.";
                :>> laneId = "monad";
                :>> laneLabel = "Either monad";
                :>> laneOrder = "1";
                :>> laneMemberOrder = "3";
            }
        }

        // output
        item eSaved {
            in value;
            @FpNodePresentation {
                :>> label = "Either e Saved";
                :>> role = "type";
                :>> tooltip = "Either e Saved — Right on the happy path; the very first Left otherwise.";
                :>> laneId = "plain";
                :>> laneLabel = "Plain values & functions";
                :>> laneOrder = "0";
                :>> laneMemberOrder = "4";
            }
        }

        // main flow runs through the bind nodes
        flow from raw.value to pureRaw.a;
        flow from pureRaw._ to bindParse.ma { @FpEdgePresentation { :>> label = "Either e String"; } }
        flow from bindParse._ to bindValidate.ma { @FpEdgePresentation { :>> label = "Either e Parsed"; } }
        flow from bindValidate._ to bindSave.ma { @FpEdgePresentation { :>> label = "Either e Valid"; } }
        flow from bindSave._ to eSaved.value { @FpEdgePresentation { :>> label = "Either e Saved"; } }

        // each fallible function is supplied to its bind as the f argument
        flow from parseFn.value to bindParse.f;
        flow from validateFn.value to bindValidate.f;
        flow from saveFn.value to bindSave.f;

        // ── Swimlanes ───────────────────────────────────────────────────────
        // Top lane: raw input, final output, and the user-supplied fallible
        // functions all live in plain-value land.
        // Bottom lane: pure (entry into the monad) and the bind chain — the
        // operations that work on the elevated values.

    }
    view diagram : FpActivityView {
        @FpViewPresentation {
            :>> name = "parseValidateSave";
        }
        doc /*With pure + bind: Left propagates automatically; every step has the same shape*/
        expose ParseValidateSaveWith;
        render fpActivityDiagram;
    }
}

