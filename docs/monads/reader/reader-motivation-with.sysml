// SysML v2 — Reader motivation: WITH the Reader monad (bind + pure)
//
// The producing functions DO NOT COMPOSE naturally:
//   asksHost : Config → String
//   asksPort : Config → Int        ← also expects Config, not Reader Config String
//   build    : String → Int → URL  ← expects plain values, not Readers
//
// Two combinators do all the work:
//   pure  : a → Reader r a                              — ignore the env, return a
//   (>>=) : Reader r a → (a → Reader r b) → Reader r b
//
// bind feeds the SAME env to both sides: the inner function receives
// the unwrapped a and produces a new Reader, which is then run with
// the same env.  asks lifts a getter Config → X into Reader Config X.
// runReader env supplies the env exactly once at the top of the chain.

package ReaderMotivationWith {
    private import FpDiagram::*;
    private import ScalarValues::String;

    item def Int;
    item def a;

    action def AsksHost {
        out _ {
            @FpNodePresentation {
                :>> typeLabel = "Reader Config String";
                :>> label = "";
            }
        }
    }

    action def AsksPort {
        out _ {
            @FpNodePresentation {
                :>> typeLabel = "Reader Config Int";
                :>> label = "";
            }
        }
    }

    action def BuildUrl {
        in  host : String;
        in  portNum : Int;
        out _ {
            @FpNodePresentation {
                :>> typeLabel = "URL";
                :>> label = "";
            }
        }
    }

    // pure : a → Reader r a
    action def Pure {
        in  a : a;
        out _ {
            @FpNodePresentation {
                :>> typeLabel = "Reader r a";
                :>> label = "";
            }
        }
    }

    // bind : Reader r a → (a → Reader r b) → Reader r b
    action def Bind {
        in  ma {
            @FpNodePresentation {
                :>> typeLabel = "Reader r a";
            }
        }
        in  f {
            @FpNodePresentation {
                :>> typeLabel = "a ⟶ Reader r b";
            }
        }
        out _ {
            @FpNodePresentation {
                :>> typeLabel = "Reader r b";
                :>> label = "";
            }
        }
    }

    action def BuildUrlWith {
        // entry — first projection from the env
        action asksHost  : AsksHost {
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = "asks (.host) : Reader Config String — projects host out of the implicit env.";
                :>> laneId = "monad";
                :>> laneLabel = "Reader monad";
                :>> laneOrder = "1";
                :>> laneMemberOrder = "0";
            }
        }

        // bind threads the unwrapped host into the next Reader-producing function
        item readPortFn {
            out value;
            @FpNodePresentation {
                :>> label = "String ⟶ Reader Config (String, Int)";
                :>> role = "hof";
                :>> tooltip = "λhost. asksPort >>= λport. pure (host, port). HOF argument — captures host in scope while running asksPort under the same env.";
                :>> laneId = "plain";
                :>> laneLabel = "Plain values & functions";
                :>> laneOrder = "0";
                :>> laneMemberOrder = "0";
            }
        }
        action bindHost  : Bind {
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = ">>= : runs asksHost with env, then runs the continuation (which itself returns a Reader) with the SAME env.";
                :>> laneId = "monad";
                :>> laneLabel = "Reader monad";
                :>> laneOrder = "1";
                :>> laneMemberOrder = "1";
            }
        }

        // and once both host and port are in scope, the final pure step
        // wraps the constructed URL back into Reader
        item pureUrlFn {
            out value;
            @FpNodePresentation {
                :>> label = "(String, Int) ⟶ Reader Config URL";
                :>> role = "hof";
                :>> tooltip = "λ(host, port). pure (build host port). HOF argument — wraps the pure URL back into Reader.";
                :>> laneId = "plain";
                :>> laneLabel = "Plain values & functions";
                :>> laneOrder = "0";
                :>> laneMemberOrder = "1";
            }
        }
        action bindPair  : Bind {
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = ">>= : final bind — turns the (host, port) pair into the URL via build, lifted with pure.";
                :>> laneId = "monad";
                :>> laneLabel = "Reader monad";
                :>> laneOrder = "1";
                :>> laneMemberOrder = "2";
            }
        }

        // output
        item url {
            in value;
            @FpNodePresentation {
                :>> label = "URL";
                :>> role = "type";
                :>> tooltip = "URL — final value. runReader env supplies the environment exactly once at the top of the chain.";
                :>> laneId = "plain";
                :>> laneLabel = "Plain values & functions";
                :>> laneOrder = "0";
                :>> laneMemberOrder = "2";
            }
        }

        // main flow runs through the bind nodes
        flow from asksHost._ to bindHost.ma { @FpEdgePresentation { :>> label = "Reader Config String"; } }
        flow from bindHost._ to bindPair.ma { @FpEdgePresentation { :>> label = "Reader Config (String, Int)"; } }
        flow from bindPair._ to url.value { @FpEdgePresentation { :>> label = "runReader env"; } }

        // each Reader-producing function is supplied to its bind as the f argument
        flow from readPortFn.value to bindHost.f;
        flow from pureUrlFn.value to bindPair.f;

        // ── Swimlanes ───────────────────────────────────────────────────────

    }
    view diagram : FpActivityView {
        @FpViewPresentation {
            :>> name = "buildUrl";
        }
        doc /*With pure + bind: env supplied once at the top; bind feeds it to every step*/
        expose BuildUrlWith;
        render fpActivityDiagram;
    }
}

