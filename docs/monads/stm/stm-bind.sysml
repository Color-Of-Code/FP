// SysML v2 — STM bind: implementation activity
// Structurally like IO bind — but actions operate on TVars, and the entire chain
// runs inside atomically. If any TVar read within the transaction was changed by
// another thread, ALL writes are discarded and the whole chain restarts from sa.

package STMBindImpl {
    private import FpDiagram::*;

    item def a;
    item def b;

    action def RunSA {
        in  sa {  // atomic action — reads/writes TVars
            @FpNodePresentation {
                :>> typeLabel = "STM a";
            }
        }
        out a   : a;
    }

    action def BuildNext {
        in  a   : a;
        in  f {
            @FpNodePresentation {
                :>> typeLabel = "a ⟶ STM b";
            }
        }
        out sb {  // the next atomic action, built from a
            @FpNodePresentation {
                :>> typeLabel = "STM b";
            }
        }
    }

    action def RunSB {
        in  sb {
            @FpNodePresentation {
                :>> typeLabel = "STM b";
            }
        }
        out b   : b;
    }

    action def Atomically {
        in  b_in   : b;
        out b_out  : b;   // committed result — or whole chain retries
        out retry {  // conflict detected: restart entire chain
            @FpNodePresentation {
                :>> typeLabel = "STM b";
            }
        }
    }

    action def STMBindProcess {
        item sa {
            out value;
            @FpNodePresentation {
                :>> label = "STM a";
                :>> role = "type";
                :>> tooltip = "STM a — an atomic action that reads/writes TVars. Not yet executed.";
            }
        }
        item f {
            out value;
            @FpNodePresentation {
                :>> label = "a ⟶ STM b";
                :>> role = "hof";
                :>> tooltip = "(a ⟶ STM b) — given result a, builds the next atomic action";
            }
        }
        action run_sa  : RunSA {
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = "Run sa: read/write TVars; result is tentative until atomically commits";
            }
        }
        action build   : BuildNext {
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = "Apply f(a): build the next atomic action STM b — a not-yet-run TVar action";
            }
        }
        action run_sb  : RunSB {
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = "Run f(a): read/write TVars; all writes still tentative";
            }
        }
        item b_raw   : b {
            inout value : b;
            @FpNodePresentation {
                :>> role = "value";
                :>> tooltip = "b — the result value (still tentative, not yet committed)";
            }
        }
        action commit  : Atomically {
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = "atomically: check for TVar conflicts.\n  No conflict  → commit all writes at once; b is visible to other threads\n  Conflict     → discard ALL tentative writes; restart the entire chain from run_sa";
            }
        }
        item b       : b {          // committed
            in value : b;
            @FpNodePresentation {
                :>> role = "value";
                :>> tooltip = "b — the committed result. All TVar writes from run_sa and run_sb are now atomically visible.";
            }
        }
        item retry {   // restart: run_sa again if conflict
            in value;
            @FpNodePresentation {
                :>> label = "STM b";
                :>> role = "type";
                :>> tooltip = "Retry path — the entire transaction restarts. No partial state is visible to other threads.";
            }
        }

        flow from sa.value to run_sa.sa;
        flow from run_sa.a to build.a { @FpEdgePresentation { :>> label = "a"; } }
        flow from f.value to build.f;
        flow from build.sb to run_sb.sb { @FpEdgePresentation { :>> label = "STM b"; } }
        flow from run_sb.b to b_raw.value;
        flow from b_raw.value to commit.b_in;
        flow from commit.b_out to b.value { @FpEdgePresentation { :>> label = "commit — all writes visible atomically"; } }
        flow from commit.retry to retry.value { @FpEdgePresentation { :>> label = "conflict — discard writes, restart entire chain"; } }

        first run_sa then build;
        first build then run_sb;
        first run_sb then commit;
    }
    view diagram : FpActivityView {
        @FpViewPresentation {
            :>> name = "bind";
        }
        doc /*STM bind: sequence two TVar actions; atomically commits or retries the whole chain — also called: >>=*/
        expose STMBindProcess;
        render fpActivityDiagram;
    }
}

