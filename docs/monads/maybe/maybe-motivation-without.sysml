// SysML v2 — Maybe motivation: WITHOUT the Maybe monad (bind)
//
// Every step in the chain returns Maybe X.  The caller must insert an
// explicit Nothing-guard decision after each step; one missed guard is a
// runtime error.  The earlyExit merge collects all three failure
// paths so they flow to a single Nothing output.
//
// Style: types ride on the flow edges as "name : Type", so the decision
// node IS the pattern-match.  No intermediate object boxes for the
// nullable result and the post-check confirmed value — the action's
// output type and the decision branch labels carry that information.
//
// We use "Maybe X" here (same as the with-monad diagram) to highlight
// that the type is identical — what differs is HOW you handle it:
// manual null-guards vs. automatic bind short-circuiting.

package MaybeMotivationWithout {
    private import FpDiagram::*;

    item def Address;
    item def User;
    item def UserId;

    action def FindUser {
        in  userId  : UserId;
        out _ {
            @FpNodePresentation {
                :>> typeLabel = "Maybe User";
                :>> label = "";
            }
        }
    }

    action def FindAddress {
        in  user    : User;
        out _ {
            @FpNodePresentation {
                :>> typeLabel = "Maybe Address";
                :>> label = "";
            }
        }
    }

    action def FindCity {
        in  address : Address;
        out _ {
            @FpNodePresentation {
                :>> typeLabel = "Maybe City";
                :>> label = "";
            }
        }
    }

    action def LookupUserCityWithout {
        // input
        item userId    : UserId {
            out value : UserId;
            @FpNodePresentation {
                :>> role = "value";
                :>> tooltip = "The input: a user ID to look up.";
            }
        }

        // three fallible steps
        action findUser     : FindUser {
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = "find_user(id) → Maybe User. May return Nothing if the user does not exist.";
            }
        }
        action findAddress  : FindAddress {
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = "find_address(user.address_id) → Maybe Address. May return Nothing if no address on file.";
            }
        }
        action findCity     : FindCity {
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = "find_city(address.city_id) → Maybe City. May return Nothing if the city record is missing.";
            }
        }

        // one null-guard per step — each pattern-matches its predecessor's output
        decide checkUser {
            in value;
            out absentValue;
            out presentValue;
            out hasValue : ScalarValues::Boolean;
            @FpNodePresentation {
                :>> label = "Nothing?";
                :>> tooltip = "Guard #1: pattern-matches Maybe User. The Just branch unwraps user for findAddress; Nothing joins earlyExit.";
            }
        }
        decide checkAddr {
            in value;
            out absentValue;
            out presentValue;
            out hasValue : ScalarValues::Boolean;
            @FpNodePresentation {
                :>> label = "Nothing?";
                :>> tooltip = "Guard #2: same pattern repeated. Skipping this is a latent bug.";
            }
        }
        decide checkCity {
            in value;
            out absentValue;
            out presentValue;
            out hasValue : ScalarValues::Boolean;
            @FpNodePresentation {
                :>> label = "Nothing?";
                :>> tooltip = "Guard #3: yet another check. Business logic is buried in guards.";
            }
        }

        // all null branches converge here
        merge earlyExit {
            inout value;
            @FpNodePresentation {
                :>> tooltip = "Any Nothing terminates the chain here — three separate failure paths converge.";
            }
        }

        // outputs
        item nothing {
            in value;
            @FpNodePresentation {
                :>> label = "Nothing";
                :>> role = "type";
                :>> tooltip = "Nothing — returned when any step failed. Caller must also guard against this.";
            }
        }
        item cityName {
            in value;
            @FpNodePresentation {
                :>> label = "String";
                :>> role = "value";
                :>> tooltip = "city.name — the happy-path result, reached only when all three checks pass.";
            }
        }

        // --- flows ---
        // Each action's Maybe output is carried directly to its guard,
        // labelled with the type that flows on the edge.
        flow from userId.value to findUser.userId;
        flow from findUser._ to checkUser.value { @FpEdgePresentation { :>> label = "Maybe User"; } }
        flow checkUserToEarlyExit from checkUser.absentValue to earlyExit.value { @FpEdgePresentation { :>> label = "Nothing"; } }
        first checkUser if not checkUser.hasValue then checkUserToEarlyExit;
        flow checkUserToFindAddress from checkUser.presentValue to findAddress.user { @FpEdgePresentation { :>> label = "Just user"; } }
        first checkUser if checkUser.hasValue then checkUserToFindAddress;          // confirmed non-null

        flow from findAddress._ to checkAddr.value { @FpEdgePresentation { :>> label = "Maybe Address"; } }
        flow checkAddrToEarlyExit from checkAddr.absentValue to earlyExit.value { @FpEdgePresentation { :>> label = "Nothing"; } }
        first checkAddr if not checkAddr.hasValue then checkAddrToEarlyExit;
        flow checkAddrToFindCity from checkAddr.presentValue to findCity.address { @FpEdgePresentation { :>> label = "Just address"; } }
        first checkAddr if checkAddr.hasValue then checkAddrToFindCity;        // confirmed non-null

        flow from findCity._ to checkCity.value { @FpEdgePresentation { :>> label = "Maybe City"; } }
        flow checkCityToEarlyExit from checkCity.absentValue to earlyExit.value { @FpEdgePresentation { :>> label = "Nothing"; } }
        first checkCity if not checkCity.hasValue then checkCityToEarlyExit;
        flow checkCityToCityName from checkCity.presentValue to cityName.value { @FpEdgePresentation { :>> label = "Just city → name"; } }
        first checkCity if checkCity.hasValue then checkCityToCityName;    // happy-path extract

        flow from earlyExit.value to nothing.value;
    }
    view diagram : FpActivityView {
        @FpViewPresentation {
            :>> name = "lookupUserCity";
        }
        doc /*Without bind: explicit Nothing guard at every step*/
        expose LookupUserCityWithout;
        render fpActivityDiagram;
    }
}

