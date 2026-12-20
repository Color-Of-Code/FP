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

    item def Parsed;
    item def String;
    item def Valid;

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
            out value : String;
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
        decide checkParse {
            in value;
            out leftError;
            out rightValue;
            out isRight : ScalarValues::Boolean;
            @FpNodePresentation {
                :>> label = "Left?";
                :>> tooltip = "Guard #1: pattern-matches Either e Parsed. The Right branch unwraps parsed for validate; Left joins errorRail.";
            }
        }
        decide checkValidate {
            in value;
            out leftError;
            out rightValue;
            out isRight : ScalarValues::Boolean;
            @FpNodePresentation {
                :>> label = "Left?";
                :>> tooltip = "Guard #2: same pattern repeated. Skipping this is a latent bug.";
            }
        }
        decide checkSave {
            in value;
            out leftError;
            out rightValue;
            out isRight : ScalarValues::Boolean;
            @FpNodePresentation {
                :>> label = "Left?";
                :>> tooltip = "Guard #3: yet another check. Business logic is buried in guards.";
            }
        }

        // all Left branches converge here
        merge errorRail {
            inout value;
            @FpNodePresentation {
                :>> tooltip = "Any Left terminates the chain here — three separate failure paths converge.";
            }
        }

        // outputs
        item errOut {
            in value;
            @FpNodePresentation {
                :>> label = "Left e";
                :>> role = "type";
                :>> tooltip = "Left e — returned when any step failed. Caller must also inspect this.";
            }
        }
        item saved {
            in value;
            @FpNodePresentation {
                :>> label = "Right Saved";
                :>> role = "value";
                :>> tooltip = "Right Saved — the happy-path result, reached only when all three checks pass.";
            }
        }

        // happy path
        flow from raw.value to parse.raw;
        flow from parse._ to checkParse.value { @FpEdgePresentation { :>> label = "Either e Parsed"; } }
        flow checkParseToErrorRail from checkParse.leftError to errorRail.value { @FpEdgePresentation { :>> label = "Left e"; } }
        first checkParse if not checkParse.isRight then checkParseToErrorRail;
        flow checkParseToValidate from checkParse.rightValue to validate.parsed { @FpEdgePresentation { :>> label = "Right parsed"; } }
        first checkParse if checkParse.isRight then checkParseToValidate;

        flow from validate._ to checkValidate.value { @FpEdgePresentation { :>> label = "Either e Valid"; } }
        flow checkValidateToErrorRail from checkValidate.leftError to errorRail.value { @FpEdgePresentation { :>> label = "Left e"; } }
        first checkValidate if not checkValidate.isRight then checkValidateToErrorRail;
        flow checkValidateToSave from checkValidate.rightValue to save.valid { @FpEdgePresentation { :>> label = "Right valid"; } }
        first checkValidate if checkValidate.isRight then checkValidateToSave;

        flow from save._ to checkSave.value { @FpEdgePresentation { :>> label = "Either e Saved"; } }
        flow checkSaveToErrorRail from checkSave.leftError to errorRail.value { @FpEdgePresentation { :>> label = "Left e"; } }
        first checkSave if not checkSave.isRight then checkSaveToErrorRail;
        flow checkSaveToSaved from checkSave.rightValue to saved.value { @FpEdgePresentation { :>> label = "Right saved"; } }
        first checkSave if checkSave.isRight then checkSaveToSaved;

        flow from errorRail.value to errOut.value;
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

