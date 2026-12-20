// SysML v2 — STM monad IBD: the transaction that bind returns
// (>>=) :: STM a ⟶ (a ⟶ STM b) ⟶ STM b      m >>= f = join (fmap f m)
//
// Generic shape: see docs/19-monad/monad-ibd.sysml. An STM value is a transaction recipe, so
// the «block» frame is the transaction that bind returns, as atomically executes it: its only
// boundary port is the result b it produces. The two things bind was applied to, ma and f, are
// fixed (captured) inside. Here fmap and join are fused into what STM actually does —
// IO-style sequencing inside ONE transaction:
//   • both steps read and write TVars through the same transaction log
//   • nothing is visible to other threads until the whole log commits
//   • a conflict (or retry) in either step discards the log and re-runs everything

package STMSignature {
    private import FpDiagram::*;

    part def bound {
        port out result : "b" {
            @FpNodePresentation {
                :>> tooltip = "b — the result once atomically has committed the whole transaction";
            }
        }

        part ma : "STM a — captured" {
            @FpNodePresentation {
                :>> role = "hof";
                :>> tooltip = "ma : STM a — an atomic action on TVars (transactional variables). Not yet committed; fixed when bind was applied.";
            }
        }
        part f : "a ⟶ STM b — captured" {
            @FpNodePresentation {
                :>> role = "hof";
                :>> tooltip = "f : a ⟶ STM b — user code; given result a of the first action, constructs the next atomic step; fixed when bind was applied";
            }
        }
        part log : "transaction log" {
            @FpNodePresentation {
                :>> role = "value";
                :>> tooltip = "The transaction log: TVar reads and tentative writes are recorded here, not applied. One log is shared by both steps.";
            }
        }

        part run_ma : "run ma" {
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = "Run the first action against the log, producing a.";
            }
            port in  m   : "STM a";
            port in  log : "log";
            port out _   : "a";
        }
        part call : "f a" {
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = "Apply f to the result: yields the next atomic action, not yet run.";
            }
            port in  f : "a ⟶ STM b";
            port in  a : "a";
            port out _ : "STM b";
        }
        part run_next : "run (f a)" {
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = "The STM-specific join: run the action f built against the SAME log, so both steps form one atomic unit.";
            }
            port in  m   : "STM b";
            port in  log : "log";
            port out _   : "b";
        }
        part commit : "commit or retry" {
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = "atomically: validate the log against the current TVar values. If nothing conflicts, publish all writes at once; otherwise (or on retry) discard the log and start over.";
            }
            port in  _ : "b";
            port out _ : "b";
        }

        connection connect ma         to run_ma.m : "captured";
        connection connect log        to run_ma.log : "shared log";
        connection connect run_ma._   to call.a : "result";
        connection connect f          to call.f : "captured";
        connection connect call._     to run_next.m : "next action";
        connection connect log        to run_next.log : "same log";
        connection connect run_next._ to commit._ : "tentative result";
        connection connect commit._   to result;
    }

    view diagram : FpIbdView {
        @FpViewPresentation {
            :>> name = "bind";
        }
        doc /*bind :: STM a ⟶ (a ⟶ STM b) ⟶ STM b — inside bind: both actions run against one shared transaction log that commits or retries as a whole — also called: >>=*/
        expose bound;
        render fpIbdDiagram;
    }
}
