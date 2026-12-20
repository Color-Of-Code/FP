// SysML v2 — State motivation: WITH the State monad (bind + pure)
//
// The producing functions DO NOT COMPOSE naturally:
//   step1 : A → State s B
//   step2 : B → State s C        ← expects B, not State s B
//   step3 : C → State s D        ← expects C, not State s C
//
// Two combinators do all the work:
//   pure  : a → State s a                            — lift a plain value, leaving s alone
//   (>>=) : State s a → (a → State s b) → State s b
//
// pure starts the chain.  Each bind threads the latest state s'
// through automatically: it runs the previous State s a with the
// current state to get (a, s'), then runs the next function with s'.
// Manually passing the wrong state is structurally impossible.

package StateMotivationWith {
    private import FpDiagram::*;

    item def A;
    item def B;
    item def C;
    item def a;

    action def Step1 {
        in  a : A;
        out _ {
            @FpNodePresentation {
                :>> typeLabel = "State s B";
                :>> label = "";
            }
        }
    }

    action def Step2 {
        in  b : B;
        out _ {
            @FpNodePresentation {
                :>> typeLabel = "State s C";
                :>> label = "";
            }
        }
    }

    action def Step3 {
        in  c : C;
        out _ {
            @FpNodePresentation {
                :>> typeLabel = "State s D";
                :>> label = "";
            }
        }
    }

    // pure : a → State s a
    action def Pure {
        in  a : a;
        out _ {
            @FpNodePresentation {
                :>> typeLabel = "State s a";
                :>> label = "";
            }
        }
    }

    // bind : State s a → (a → State s b) → State s b
    action def Bind {
        in  ma {
            @FpNodePresentation {
                :>> typeLabel = "State s a";
            }
        }
        in  f {
            @FpNodePresentation {
                :>> typeLabel = "a ⟶ State s b";
            }
        }
        out _ {
            @FpNodePresentation {
                :>> typeLabel = "State s b";
                :>> label = "";
            }
        }
    }

    action def StateChainWith {
        // input
        item initial   : A {
            out value : A;
            @FpNodePresentation {
                :>> role = "value";
                :>> tooltip = "Plain input value of type A — does not include the state.";
                :>> laneId = "plain";
                :>> laneLabel = "Plain values & functions";
                :>> laneOrder = "0";
                :>> laneMemberOrder = "0";
            }
        }

        // lift the plain value into State — entry point
        action pureA     : Pure {
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = "pure : A → State s A. Returns (a, s) — leaves s untouched.";
                :>> laneId = "monad";
                :>> laneLabel = "State monad";
                :>> laneOrder = "1";
                :>> laneMemberOrder = "0";
            }
        }

        // each subsequent step is bind + a producing function (HOF argument)
        item step1Fn {
            out value;
            @FpNodePresentation {
                :>> label = "A ⟶ State s B";
                :>> role = "hof";
                :>> tooltip = "step1 : A → State s B. HOF argument — its input is A, not State s A.";
                :>> laneId = "plain";
                :>> laneLabel = "Plain values & functions";
                :>> laneOrder = "0";
                :>> laneMemberOrder = "1";
            }
        }
        action bindStep1 : Bind {
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = ">>= : runs the State action, threads s' into step1, returns step1's (b, s'').";
                :>> laneId = "monad";
                :>> laneLabel = "State monad";
                :>> laneOrder = "1";
                :>> laneMemberOrder = "1";
            }
        }

        item step2Fn {
            out value;
            @FpNodePresentation {
                :>> label = "B ⟶ State s C";
                :>> role = "hof";
                :>> tooltip = "step2 : B → State s C. Same: supplied to bind as the continuation.";
                :>> laneId = "plain";
                :>> laneLabel = "Plain values & functions";
                :>> laneOrder = "0";
                :>> laneMemberOrder = "2";
            }
        }
        action bindStep2 : Bind {
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = ">>= : threads the latest state into step2 automatically. No way to supply the wrong state.";
                :>> laneId = "monad";
                :>> laneLabel = "State monad";
                :>> laneOrder = "1";
                :>> laneMemberOrder = "2";
            }
        }

        item step3Fn {
            out value;
            @FpNodePresentation {
                :>> label = "C ⟶ State s D";
                :>> role = "hof";
                :>> tooltip = "step3 : C → State s D. Same: supplied to bind as the continuation.";
                :>> laneId = "plain";
                :>> laneLabel = "Plain values & functions";
                :>> laneOrder = "0";
                :>> laneMemberOrder = "3";
            }
        }
        action bindStep3 : Bind {
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = ">>= : threads the latest state into step3 automatically.";
                :>> laneId = "monad";
                :>> laneLabel = "State monad";
                :>> laneOrder = "1";
                :>> laneMemberOrder = "3";
            }
        }

        // output
        item outResult {
            in value;
            @FpNodePresentation {
                :>> label = "(D, sFinal)";
                :>> role = "type";
                :>> tooltip = "runState s0 supplies the initial state and returns the final value alongside the final state.";
                :>> laneId = "plain";
                :>> laneLabel = "Plain values & functions";
                :>> laneOrder = "0";
                :>> laneMemberOrder = "4";
            }
        }

        // main flow runs through the bind nodes
        flow from initial.value to pureA.a;
        flow from pureA._ to bindStep1.ma { @FpEdgePresentation { :>> label = "State s A"; } }
        flow from bindStep1._ to bindStep2.ma { @FpEdgePresentation { :>> label = "State s B"; } }
        flow from bindStep2._ to bindStep3.ma { @FpEdgePresentation { :>> label = "State s C"; } }
        flow from bindStep3._ to outResult.value { @FpEdgePresentation { :>> label = "runState s0"; } }

        // each producing function is supplied to its bind as the f argument
        flow from step1Fn.value to bindStep1.f;
        flow from step2Fn.value to bindStep2.f;
        flow from step3Fn.value to bindStep3.f;

        // ── Swimlanes ───────────────────────────────────────────────────────

    }
    view diagram : FpActivityView {
        @FpViewPresentation {
            :>> name = "stateChain";
        }
        doc /*With pure + bind: state threads automatically; using a stale state is impossible*/
        expose StateChainWith;
        render fpActivityDiagram;
    }
}

