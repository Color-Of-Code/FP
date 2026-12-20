// SysML v2 — STM retry: implementation activity
// retry :: STM a
//
// Abort and roll back the current transaction, then block until at least
// one TVar in the read set changes; only then re-run the transaction.
// retry is the STM equivalent of "wait for the world to be ready".

package STMRetryImpl {
    private import FpDiagram::*;

    action def Retry {
        out sa {   // never produces a value on this branch
            @FpNodePresentation {
                :>> typeLabel = "STM a";
            }
        }
    }

    action def STMRetryProcess {
        action retry : Retry {
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = "Retry: discard the transaction's pending writes, suspend the thread, wake when any TVar in the read set is written by another thread.";
            }
        }
        item sa {
            in value;
            @FpNodePresentation {
                :>> label = "STM a";
                :>> role = "type";
                :>> tooltip = "STM a — type-polymorphic in a because retry never returns through the value channel; the runtime handles the resumption.";
            }
        }

        flow from retry.sa to sa.value { @FpEdgePresentation { :>> label = "block; rollback; re-run on TVar change"; } }
    }
    view diagram : FpActivityView {
        @FpViewPresentation {
            :>> name = "retry";
        }
        doc /*retry :: STM a   (abort + block until a watched TVar changes; then restart) — primitive*/
        expose STMRetryProcess;
        render fpActivityDiagram;
    }
}

