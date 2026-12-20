// SysML v2 — Either motivation: WITHOUT the Either monad (bind)
//
// Every step in the chain returns Either e X.  The caller must insert
// an explicit Left-guard decision after each step; one missed guard
// silently feeds garbage into the next step.  All three failure paths
// converge on a shared error rail.
//
// We use "Either e X" here (same as the with-monad diagram) to
// highlight that the type is identical — what differs is HOW you
// handle it: manual case/match vs. automatic bind short-circuiting.

package EitherMotivationWithout {
    private import FpDiagram::*;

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

    action def ParseValidateSaveWithout {
        // input
        item raw : String {
            @FpNodePresentation {
                :>> role = "value";
                :>> tooltip = "Raw input — for example a request body or untrusted user data.";
            }
        }

        // three fallible steps
        action parse    : Parse {
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = "parse(raw) → Either e Parsed. Returns Right parsed on success or Left e on a parse error.";
            }
        }
        action validate : Validate {
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = "validate(parsed) → Either e Valid. May return Left if a business rule is violated.";
            }
        }
        action save     : Save {
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = "save(valid) → Either e Saved. May return Left on a database / IO failure.";
            }
        }

        // one Left-guard per step — each pattern-matches its predecessor's output
        decide checkParse    : "Left?" {
            @FpNodePresentation {
                :>> tooltip = "Guard #1: pattern-matches Either e Parsed. The Right branch unwraps parsed for validate; Left joins errorRail.";
            }
        }
        decide checkValidate : "Left?" {
            @FpNodePresentation {
                :>> tooltip = "Guard #2: same pattern repeated. Skipping this is a latent bug.";
            }
        }
        decide checkSave     : "Left?" {
            @FpNodePresentation {
                :>> tooltip = "Guard #3: yet another check. Business logic is buried in guards.";
            }
        }

        // all Left branches converge here
        merge errorRail {
            @FpNodePresentation {
                :>> tooltip = "Any Left terminates the chain here — three separate failure paths converge.";
            }
        }

        // outputs
        item errOut {
            @FpNodePresentation {
                :>> label = "Left e";
                :>> role = "type";
                :>> tooltip = "Left e — returned when any step failed. Caller must also inspect this.";
            }
        }
        item saved {
            @FpNodePresentation {
                :>> label = "Right Saved";
                :>> role = "value";
                :>> tooltip = "Right Saved — the happy-path result, reached only when all three checks pass.";
            }
        }

        // happy path
        flow from raw           to parse;
        flow from parse         to checkParse    : "Either e Parsed";
        flow from checkParse    to errorRail     : "Left e";
        flow from checkParse    to validate      : "Right parsed";

        flow from validate      to checkValidate : "Either e Valid";
        flow from checkValidate to errorRail     : "Left e";
        flow from checkValidate to save          : "Right valid";

        flow from save          to checkSave     : "Either e Saved";
        flow from checkSave     to errorRail     : "Left e";
        flow from checkSave     to saved         : "Right saved";

        flow from errorRail     to errOut;
    }
    view diagram : FpActivityView {
        @FpViewPresentation {
            :>> name = "parseValidateSave";
        }
        doc /*Without bind: explicit Left guard at every step*/
        expose ParseValidateSaveWithout;
        render fpActivityDiagram;
    }
}

