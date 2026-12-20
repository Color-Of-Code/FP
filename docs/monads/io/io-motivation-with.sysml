// SysML v2 — IO motivation: WITH the IO monad (bind + pure)
//
// The effectful functions DO NOT COMPOSE naturally:
//   readFile   : FilePath → IO Config
//   logMessage : Config   → IO ()        ← expects Config, not IO Config
//   compute    : Config   → IO Int       ← expects Config, not IO ()
//
// (The chain re-uses cfg between logMessage and compute via a let;
//  bind threads it through together with effect-ordering.)
//
// Two combinators do all the work:
//   pure  : a → IO a                          — describe a no-effect computation
//   (>>=) : IO a → (a → IO b) → IO b
//
// pure lifts the plain FilePath into IO.  Each bind sequences effects
// deterministically: no surprise reorderings, no callers caught off
// guard.  IO appears in every signature so callers cannot ignore it.

package IOMotivationWith {
    private import FpDiagram::*;

    item def Config;
    item def a;

    action def ReadFile {
        in  path {
            @FpNodePresentation {
                :>> typeLabel = "FilePath";
            }
        }
        out _ {
            @FpNodePresentation {
                :>> typeLabel = "IO Config";
                :>> label = "";
            }
        }
    }

    action def LogAndCompute {
        in  cfg  : Config;
        out _ {
            @FpNodePresentation {
                :>> typeLabel = "IO Int";
                :>> label = "";
            }
        }
    }

    // pure : a → IO a
    action def Pure {
        in  a : a;
        out _ {
            @FpNodePresentation {
                :>> typeLabel = "IO a";
                :>> label = "";
            }
        }
    }

    // bind : IO a → (a → IO b) → IO b
    action def Bind {
        in  ma {
            @FpNodePresentation {
                :>> typeLabel = "IO a";
            }
        }
        in  f {
            @FpNodePresentation {
                :>> typeLabel = "a ⟶ IO b";
            }
        }
        out _ {
            @FpNodePresentation {
                :>> typeLabel = "IO b";
                :>> label = "";
            }
        }
    }

    action def ComputeWith {
        // input
        item path {
            out value;
            @FpNodePresentation {
                :>> label = "FilePath";
                :>> role = "value";
                :>> tooltip = "FilePath — plain input. Pure callers see only this in the API.";
                :>> laneId = "plain";
                :>> laneLabel = "Plain values & functions";
                :>> laneOrder = "0";
                :>> laneMemberOrder = "0";
            }
        }

        // lift the plain path into IO — entry point of the chain
        action purePath    : Pure {
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = "pure : FilePath → IO FilePath. Lifts the plain path so the chain can start uniformly with bind.";
                :>> laneId = "monad";
                :>> laneLabel = "IO monad";
                :>> laneOrder = "1";
                :>> laneMemberOrder = "0";
            }
        }

        // bind in readFile
        item readFileFn {
            out value;
            @FpNodePresentation {
                :>> label = "FilePath ⟶ IO Config";
                :>> role = "hof";
                :>> tooltip = "readFile : FilePath → IO Config. HOF argument — its input is FilePath, not IO FilePath, so it cannot sit on the main flow.";
                :>> laneId = "plain";
                :>> laneLabel = "Plain values & functions";
                :>> laneOrder = "0";
                :>> laneMemberOrder = "1";
            }
        }
        action bindRead    : Bind {
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = ">>= : sequences readFile after pure. The runtime guarantees this effect happens before the next bind.";
                :>> laneId = "monad";
                :>> laneLabel = "IO monad";
                :>> laneOrder = "1";
                :>> laneMemberOrder = "1";
            }
        }

        // bind in the log-then-compute continuation (a single function
        // because both effects need cfg in scope)
        item logCompFn {
            out value;
            @FpNodePresentation {
                :>> label = "Config ⟶ IO Int";
                :>> role = "hof";
                :>> tooltip = "λcfg. logMessage cfg >> compute cfg : Config → IO Int. HOF argument — runs both side-effects in order, both seeing cfg.";
                :>> laneId = "plain";
                :>> laneLabel = "Plain values & functions";
                :>> laneOrder = "0";
                :>> laneMemberOrder = "2";
            }
        }
        action bindLogComp : Bind {
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = ">>= : sequences the (logMessage cfg >> compute cfg) continuation. Effect order is deterministic.";
                :>> laneId = "monad";
                :>> laneLabel = "IO monad";
                :>> laneOrder = "1";
                :>> laneMemberOrder = "2";
            }
        }

        // output
        item ioResult {
            in value;
            @FpNodePresentation {
                :>> label = "IO Int";
                :>> role = "type";
                :>> tooltip = "IO Int — the final described program. The runtime (main) is the only thing that actually executes it.";
                :>> laneId = "plain";
                :>> laneLabel = "Plain values & functions";
                :>> laneOrder = "0";
                :>> laneMemberOrder = "3";
            }
        }

        // main flow runs through the bind nodes
        flow from path.value to purePath.a;
        flow from purePath._ to bindRead.ma { @FpEdgePresentation { :>> label = "IO FilePath"; } }
        flow from bindRead._ to bindLogComp.ma { @FpEdgePresentation { :>> label = "IO Config"; } }
        flow from bindLogComp._ to ioResult.value { @FpEdgePresentation { :>> label = "IO Int"; } }

        // each effectful function is supplied to its bind as the f argument
        flow from readFileFn.value to bindRead.f;
        flow from logCompFn.value to bindLogComp.f;

        // ── Swimlanes ───────────────────────────────────────────────────────

    }
    view diagram : FpActivityView {
        @FpViewPresentation {
            :>> name = "compute";
        }
        doc /*With pure + bind: effects in the type, sequenced explicitly through bind*/
        expose ComputeWith;
        render fpActivityDiagram;
    }
}

