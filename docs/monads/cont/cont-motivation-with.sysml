// SysML v2 — Cont motivation: WITH the Cont monad and callCC (bind + pure)
//
// The continuation-producing functions DO NOT COMPOSE naturally:
//   step1 : a → Cont r b
//   step2 : b → Cont r c        ← expects b, not Cont r b
//   step3 : c → Cont r d        ← expects c, not Cont r c
//
// Two combinators do the linear work:
//   pure  : a → Cont r a                              — return: lift into the continuation
//   (>>=) : Cont r a → (a → Cont r b) → Cont r b
//
// callCC captures the current continuation and binds it to a local
// name (commonly k or exit).  Calling exit a inside the chain jumps
// straight to the runCont call site, skipping every step in between —
// no sentinel, no manual propagation.

package ContMotivationWith {
    private import FpDiagram::*;

    item def a;
    item def b;
    item def c;

    action def CallCC {
        in  body {
            @FpNodePresentation {
                :>> typeLabel = "(b ⟶ Cont r b) ⟶ Cont r b";
            }
        }
        out _ {
            @FpNodePresentation {
                :>> typeLabel = "Cont r b";
                :>> label = "";
            }
        }
    }

    action def Step1 {
        in  a : a;
        out _ {
            @FpNodePresentation {
                :>> typeLabel = "Cont r b";
                :>> label = "";
            }
        }
    }

    action def Step2 {
        in  b : b;
        out _ {
            @FpNodePresentation {
                :>> typeLabel = "Cont r c";
                :>> label = "";
            }
        }
    }

    action def Step3 {
        in  c : c;
        out _ {
            @FpNodePresentation {
                :>> typeLabel = "Cont r d";
                :>> label = "";
            }
        }
    }

    // bind : Cont r a → (a → Cont r b) → Cont r b
    action def Bind {
        in  ma {
            @FpNodePresentation {
                :>> typeLabel = "Cont r a";
            }
        }
        in  f {
            @FpNodePresentation {
                :>> typeLabel = "a ⟶ Cont r b";
            }
        }
        out _ {
            @FpNodePresentation {
                :>> typeLabel = "Cont r b";
                :>> label = "";
            }
        }
    }

    action def ContChainWith {
        // entry: callCC seeds the chain with a Cont r b that has
        // captured the current continuation as `exit`
        action callCC    : CallCC {
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = "callCC : ((b → Cont r b) → Cont r b) → Cont r b. Captures the current continuation as exit and seeds the chain.";
                :>> laneId = "monad";
                :>> laneLabel = "Cont monad";
                :>> laneOrder = "1";
                :>> laneMemberOrder = "0";
            }
        }

        // each step is bind + a continuation-producing function
        item step1Fn {
            out value;
            @FpNodePresentation {
                :>> label = "b ⟶ Cont r c";
                :>> role = "hof";
                :>> tooltip = "step1 : b → Cont r c. HOF argument — input is b, not Cont r b.";
                :>> laneId = "plain";
                :>> laneLabel = "Plain values & functions";
                :>> laneOrder = "0";
                :>> laneMemberOrder = "0";
            }
        }
        action bindStep1 : Bind {
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = ">>= : sequences step1 after callCC. Skipped if exit was already called.";
                :>> laneId = "monad";
                :>> laneLabel = "Cont monad";
                :>> laneOrder = "1";
                :>> laneMemberOrder = "1";
            }
        }

        item step2Fn {
            out value;
            @FpNodePresentation {
                :>> label = "c ⟶ Cont r d";
                :>> role = "hof";
                :>> tooltip = "step2 : c → Cont r d. HOF argument.";
                :>> laneId = "plain";
                :>> laneLabel = "Plain values & functions";
                :>> laneOrder = "0";
                :>> laneMemberOrder = "1";
            }
        }
        action bindStep2 : Bind {
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = ">>= : sequences step2. Same pattern.";
                :>> laneId = "monad";
                :>> laneLabel = "Cont monad";
                :>> laneOrder = "1";
                :>> laneMemberOrder = "2";
            }
        }

        item step3Fn {
            out value;
            @FpNodePresentation {
                :>> label = "d ⟶ Cont r e";
                :>> role = "hof";
                :>> tooltip = "step3 : d → Cont r e. HOF argument.";
                :>> laneId = "plain";
                :>> laneLabel = "Plain values & functions";
                :>> laneOrder = "0";
                :>> laneMemberOrder = "2";
            }
        }
        action bindStep3 : Bind {
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = ">>= : sequences step3. Same pattern.";
                :>> laneId = "monad";
                :>> laneLabel = "Cont monad";
                :>> laneOrder = "1";
                :>> laneMemberOrder = "3";
            }
        }

        // output
        item outVal {
            in value;
            @FpNodePresentation {
                :>> label = "r";
                :>> role = "type";
                :>> tooltip = "r — the final continuation result. Reached either by completing the chain or by the exit shortcut.";
                :>> laneId = "plain";
                :>> laneLabel = "Plain values & functions";
                :>> laneOrder = "0";
                :>> laneMemberOrder = "3";
            }
        }

        // main flow runs through the bind nodes
        flow from callCC._ to bindStep1.ma { @FpEdgePresentation { :>> label = "Cont r b"; } }
        flow from bindStep1._ to bindStep2.ma { @FpEdgePresentation { :>> label = "Cont r c"; } }
        flow from bindStep2._ to bindStep3.ma { @FpEdgePresentation { :>> label = "Cont r d"; } }
        flow from bindStep3._ to outVal.value { @FpEdgePresentation { :>> label = "runCont"; } }

        // each step function is supplied to its bind as the f argument
        flow from step1Fn.value to bindStep1.f;
        flow from step2Fn.value to bindStep2.f;
        flow from step3Fn.value to bindStep3.f;

        // ── Swimlanes ───────────────────────────────────────────────────────

        // captured continuation: calling exit a inside any step jumps
        // directly to the runCont call site, bypassing every bind
        flow from callCC._ to outVal.value { @FpEdgePresentation { :>> label = "exit a — direct jump (skips all binds)"; } }
    }
    view diagram : FpActivityView {
        @FpViewPresentation {
            :>> name = "contChain";
        }
        doc /*With callCC + bind: linear steps via bind; exit short-circuits straight to runCont*/
        expose ContChainWith;
        render fpActivityDiagram;
    }
}

