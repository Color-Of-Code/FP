// SysML v2 — Maybe motivation: WITH the Maybe monad (bind + pure)
//
// The fallible functions DO NOT COMPOSE naturally:
//   findUser    : UserId  → Maybe User
//   findAddress : User    → Maybe Address      ← expects User, not Maybe User
//   findCity    : Address → Maybe City         ← expects Address, not Maybe Address
//   liftName    : City    → Maybe String       ← expects City, not Maybe City
//
// Two combinators do all the work:
//   pure  : a → Maybe a                       — lift a plain value into Maybe
//   (>>=) : Maybe a → (a → Maybe b) → Maybe b — chain a fallible step
//
// pure starts the chain by lifting the plain UserId into Maybe UserId;
// every subsequent step is bind applied to a Maybe value and the next
// fallible function (passed in as an HOF argument).  All four steps
// have the same shape — that uniformity is the point.

package MaybeMotivationWith {
    private import FpDiagram::*;

    item def Address;
    item def City;
    item def User;
    item def UserId;
    item def a;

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

    action def LiftName {
        in  city    : City;
        out _ {
            @FpNodePresentation {
                :>> typeLabel = "Maybe String";
                :>> label = "";
            }
        }
    }

    // pure : a → Maybe a
    action def Pure {
        in  a : a;
        out _ {
            @FpNodePresentation {
                :>> typeLabel = "Maybe a";
                :>> label = "";
            }
        }
    }

    // bind : Maybe a → (a → Maybe b) → Maybe b
    action def Bind {
        in  ma {
            @FpNodePresentation {
                :>> typeLabel = "Maybe a";
            }
        }
        in  f {
            @FpNodePresentation {
                :>> typeLabel = "a ⟶ Maybe b";
            }
        }
        out _ {
            @FpNodePresentation {
                :>> typeLabel = "Maybe b";
                :>> label = "";
            }
        }
    }

    action def LookupUserCityWith {
        // input
        item userId       : UserId {
            out value : UserId;
            @FpNodePresentation {
                :>> role = "value";
                :>> tooltip = "The input: a plain UserId.";
                :>> laneId = "plain";
                :>> laneLabel = "Plain values & functions";
                :>> laneOrder = "0";
                :>> laneMemberOrder = "0";
            }
        }

        // lift the plain UserId into Maybe — entry point of the chain
        action pureId       : Pure {
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = "pure : UserId → Maybe UserId. Lifts the plain value into Maybe so the chain can start uniformly with bind.";
                :>> laneId = "monad";
                :>> laneLabel = "Maybe monad";
                :>> laneOrder = "1";
                :>> laneMemberOrder = "0";
            }
        }

        // every subsequent step is bind applied to the previous Maybe
        // and the next fallible function (passed in as an HOF value).
        item findUserFn {
            out value;
            @FpNodePresentation {
                :>> label = "UserId ⟶ Maybe User";
                :>> role = "hof";
                :>> tooltip = "find_user : UserId → Maybe User. Passed as an argument to bind — its input type is UserId, not Maybe UserId, so it cannot sit on the main flow.";
                :>> laneId = "plain";
                :>> laneLabel = "Plain values & functions";
                :>> laneOrder = "0";
                :>> laneMemberOrder = "1";
            }
        }
        action bindUser     : Bind {
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = ">>= : takes Maybe UserId and (UserId → Maybe User). Unwraps Just id and applies findUser; propagates Nothing.";
                :>> laneId = "monad";
                :>> laneLabel = "Maybe monad";
                :>> laneOrder = "1";
                :>> laneMemberOrder = "1";
            }
        }

        item findAddrFn {
            out value;
            @FpNodePresentation {
                :>> label = "User ⟶ Maybe Address";
                :>> role = "hof";
                :>> tooltip = "find_address : User → Maybe Address. Same: supplied to bind as the continuation.";
                :>> laneId = "plain";
                :>> laneLabel = "Plain values & functions";
                :>> laneOrder = "0";
                :>> laneMemberOrder = "2";
            }
        }
        action bindAddr     : Bind {
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = ">>= : takes Maybe User and (User → Maybe Address). Same pattern.";
                :>> laneId = "monad";
                :>> laneLabel = "Maybe monad";
                :>> laneOrder = "1";
                :>> laneMemberOrder = "2";
            }
        }

        item findCityFn {
            out value;
            @FpNodePresentation {
                :>> label = "Address ⟶ Maybe City";
                :>> role = "hof";
                :>> tooltip = "find_city : Address → Maybe City. Same: supplied to bind as the continuation.";
                :>> laneId = "plain";
                :>> laneLabel = "Plain values & functions";
                :>> laneOrder = "0";
                :>> laneMemberOrder = "3";
            }
        }
        action bindCity     : Bind {
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = ">>= : takes Maybe Address and (Address → Maybe City). Same pattern.";
                :>> laneId = "monad";
                :>> laneLabel = "Maybe monad";
                :>> laneOrder = "1";
                :>> laneMemberOrder = "3";
            }
        }

        item liftNameFn {
            out value;
            @FpNodePresentation {
                :>> label = "City ⟶ Maybe String";
                :>> role = "hof";
                :>> tooltip = "lift_name : City → Maybe String (= pure ∘ .name). Lifts the plain String back into Maybe.";
                :>> laneId = "plain";
                :>> laneLabel = "Plain values & functions";
                :>> laneOrder = "0";
                :>> laneMemberOrder = "4";
            }
        }
        action bindName     : Bind {
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = ">>= : takes Maybe City and (City → Maybe String). Same pattern.";
                :>> laneId = "monad";
                :>> laneLabel = "Maybe monad";
                :>> laneOrder = "1";
                :>> laneMemberOrder = "4";
            }
        }

        // output
        item cityName {
            in value;
            @FpNodePresentation {
                :>> label = "Maybe String";
                :>> role = "type";
                :>> tooltip = "Maybe String — Just city.name on success; Nothing if any step failed.\nNo explicit null checks anywhere in this chain; pure starts it, bind drives it.";
                :>> laneId = "plain";
                :>> laneLabel = "Plain values & functions";
                :>> laneOrder = "0";
                :>> laneMemberOrder = "5";
            }
        }

        // main flow runs through the bind nodes
        flow from userId.value to pureId.a;
        flow from pureId._ to bindUser.ma { @FpEdgePresentation { :>> label = "Maybe UserId"; } }
        flow from bindUser._ to bindAddr.ma { @FpEdgePresentation { :>> label = "Maybe User"; } }
        flow from bindAddr._ to bindCity.ma { @FpEdgePresentation { :>> label = "Maybe Address"; } }
        flow from bindCity._ to bindName.ma { @FpEdgePresentation { :>> label = "Maybe City"; } }
        flow from bindName._ to cityName.value { @FpEdgePresentation { :>> label = "Maybe String"; } }

        // each fallible function is supplied to its bind as the f argument
        flow from findUserFn.value to bindUser.f;
        flow from findAddrFn.value to bindAddr.f;
        flow from findCityFn.value to bindCity.f;
        flow from liftNameFn.value to bindName.f;

        // ── Swimlanes ───────────────────────────────────────────────────────

    }
    view diagram : FpActivityView {
        @FpViewPresentation {
            :>> name = "lookupUserCity";
        }
        doc /*With pure + bind: every step has the same shape; bind is the glue*/
        expose LookupUserCityWith;
        render fpActivityDiagram;
    }
}

