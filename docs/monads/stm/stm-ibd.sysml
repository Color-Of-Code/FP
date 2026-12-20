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
        port result {
            out value;
            @FpNodePresentation {
                :>> typeLabel = "b";
                :>> tooltip = "b — the result once atomically has committed the whole transaction";
            }
        }

        part ma {
            @FpNodePresentation {
                :>> typeLabel = "STM a — captured";
                :>> role = "hof";
                :>> tooltip = "ma : STM a — an atomic action on TVars (transactional variables). Not yet committed; fixed when bind was applied.";
            }
        }
        part f {
            @FpNodePresentation {
                :>> typeLabel = "a ⟶ STM b — captured";
                :>> role = "hof";
                :>> tooltip = "f : a ⟶ STM b — user code; given result a of the first action, constructs the next atomic step; fixed when bind was applied";
            }
        }
        part log {
            @FpNodePresentation {
                :>> typeLabel = "transaction log";
                :>> role = "value";
                :>> tooltip = "The transaction log: TVar reads and tentative writes are recorded here, not applied. One log is shared by both steps.";
            }
        }

        part run_ma {
            @FpNodePresentation {
                :>> typeLabel = "run ma";
                :>> role = "function";
                :>> tooltip = "Run the first action against the log, producing a.";
            }
            port m {
                in value;
                @FpNodePresentation {
                    :>> typeLabel = "STM a";
                }
            }
            port log {
                in value;
                @FpNodePresentation {
                    :>> typeLabel = "log";
                }
            }
            port _ {
                out value;
                @FpNodePresentation {
                    :>> typeLabel = "a";
                    :>> label = "";
                }
            }
        }
        part call {
            @FpNodePresentation {
                :>> typeLabel = "f a";
                :>> role = "function";
                :>> tooltip = "Apply f to the result: yields the next atomic action, not yet run.";
            }
            port f {
                in value;
                @FpNodePresentation {
                    :>> typeLabel = "a ⟶ STM b";
                }
            }
            port a {
                in value;
                @FpNodePresentation {
                    :>> typeLabel = "a";
                }
            }
            port _ {
                out value;
                @FpNodePresentation {
                    :>> typeLabel = "STM b";
                    :>> label = "";
                }
            }
        }
        part run_next {
            @FpNodePresentation {
                :>> typeLabel = "run (f a)";
                :>> role = "function";
                :>> tooltip = "The STM-specific join: run the action f built against the SAME log, so both steps form one atomic unit.";
            }
            port m {
                in value;
                @FpNodePresentation {
                    :>> typeLabel = "STM b";
                }
            }
            port log {
                in value;
                @FpNodePresentation {
                    :>> typeLabel = "log";
                }
            }
            port _ {
                out value;
                @FpNodePresentation {
                    :>> typeLabel = "b";
                    :>> label = "";
                }
            }
        }
        part commit {
            @FpNodePresentation {
                :>> typeLabel = "commit or retry";
                :>> role = "function";
                :>> tooltip = "atomically: validate the log against the current TVar values. If nothing conflicts, publish all writes at once; otherwise (or on retry) discard the log and start over.";
            }
            port _ {
                in value;
                @FpNodePresentation {
                    :>> typeLabel = "b";
                    :>> label = "";
                }
            }
            port result {
                out value;
                @FpNodePresentation {
                    :>> typeLabel = "b";
                    :>> label = "";
                }
            }
        }

        connection connect ma to run_ma.m { @FpEdgePresentation { :>> label = "captured"; } }
        connection connect log to run_ma.log { @FpEdgePresentation { :>> label = "shared log"; } }
        connection connect run_ma._ to call.a { @FpEdgePresentation { :>> label = "result"; } }
        connection connect f to call.f { @FpEdgePresentation { :>> label = "captured"; } }
        connection connect call._ to run_next.m { @FpEdgePresentation { :>> label = "next action"; } }
        connection connect log to run_next.log { @FpEdgePresentation { :>> label = "same log"; } }
        connection connect run_next._ to commit._ { @FpEdgePresentation { :>> label = "tentative result"; } }
        connection connect commit.result   to result;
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
