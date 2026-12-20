// SysML v2 — STM motivation: WITH the STM monad (bind + pure)
//
// STM actions DO NOT COMPOSE naturally:
//   readA  : STM Int
//   writeA : Int → STM ()        ← expects Int, not STM Int
//   readB  : STM Int
//   writeB : Int → STM ()
//
// Two combinators do all the work:
//   pure  : a → STM a                              — describe a no-effect transaction
//   (>>=) : STM a → (a → STM b) → STM b
//
// bind sequences STM actions; the runtime tracks the read-set and
// write-set and either commits the whole chain atomically or restarts
// the transaction on conflict.  No locks, no manual ordering.

package STMMotivationWith {
    private import FpDiagram::*;

    action def ReadA {
        out _ {
            @FpNodePresentation {
                :>> typeLabel = "STM Int";
                :>> label = "";
            }
        }
    }

    action def ReadB {
        out _ {
            @FpNodePresentation {
                :>> typeLabel = "STM Int";
                :>> label = "";
            }
        }
    }

    // bind : STM a → (a → STM b) → STM b
    action def Bind {
        in  ma {
            @FpNodePresentation {
                :>> typeLabel = "STM a";
            }
        }
        in  f {
            @FpNodePresentation {
                :>> typeLabel = "a ⟶ STM b";
            }
        }
        out _ {
            @FpNodePresentation {
                :>> typeLabel = "STM b";
                :>> label = "";
            }
        }
    }

    action def TransferWith {
        // entry: readA is itself an STM action (no input)
        action readA       : ReadA {
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = "readTVar accountA : STM Int — STM action. Read tracked, not committed alone.";
                :>> laneId = "monad";
                :>> laneLabel = "STM monad";
                :>> laneOrder = "1";
                :>> laneMemberOrder = "0";
            }
        }

        // bind in writeA-then-readB-then-writeB as a single continuation
        // (writeA captures aVal; readB and writeB chain naturally)
        item writeAThenFn {
            out value;
            @FpNodePresentation {
                :>> label = "Int ⟶ STM Int";
                :>> role = "hof";
                :>> tooltip = "λaVal. writeTVar accountA (aVal - delta) >> readTVar accountB. HOF argument — captures aVal in scope.";
                :>> laneId = "plain";
                :>> laneLabel = "Plain values & functions";
                :>> laneOrder = "0";
                :>> laneMemberOrder = "0";
            }
        }
        action bindWriteA  : Bind {
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = ">>= : sequences writeA(-delta) and the readB step. Reads/writes accumulate in the transaction.";
                :>> laneId = "monad";
                :>> laneLabel = "STM monad";
                :>> laneOrder = "1";
                :>> laneMemberOrder = "1";
            }
        }

        item writeBFn {
            out value;
            @FpNodePresentation {
                :>> label = "Int ⟶ STM ()";
                :>> role = "hof";
                :>> tooltip = "λbVal. writeTVar accountB (bVal + delta). HOF argument — captures bVal.";
                :>> laneId = "plain";
                :>> laneLabel = "Plain values & functions";
                :>> laneOrder = "0";
                :>> laneMemberOrder = "1";
            }
        }
        action bindWriteB  : Bind {
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = ">>= : sequences writeB(+delta). Final step before commit.";
                :>> laneId = "monad";
                :>> laneLabel = "STM monad";
                :>> laneOrder = "1";
                :>> laneMemberOrder = "2";
            }
        }

        // output
        item commit {
            in value;
            @FpNodePresentation {
                :>> label = "IO ()";
                :>> role = "type";
                :>> tooltip = "atomically — commits all four operations as one unit, or restarts the whole transaction on conflict. No deadlock possible.";
                :>> laneId = "plain";
                :>> laneLabel = "Plain values & functions";
                :>> laneOrder = "0";
                :>> laneMemberOrder = "2";
            }
        }

        // main flow runs through the bind nodes
        flow from readA._ to bindWriteA.ma { @FpEdgePresentation { :>> label = "STM Int"; } }
        flow from bindWriteA._ to bindWriteB.ma { @FpEdgePresentation { :>> label = "STM Int"; } }
        flow from bindWriteB._ to commit.value { @FpEdgePresentation { :>> label = "atomically"; } }

        // each STM continuation is supplied as the f argument
        flow from writeAThenFn.value to bindWriteA.f;
        flow from writeBFn.value to bindWriteB.f;

        // ── Swimlanes ───────────────────────────────────────────────────────

    }
    view diagram : FpActivityView {
        @FpViewPresentation {
            :>> name = "transfer";
        }
        doc /*With pure + bind: STM actions compose freely; runtime commits atomically or retries*/
        expose TransferWith;
        render fpActivityDiagram;
    }
}

