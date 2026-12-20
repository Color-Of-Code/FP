// SysML v2 — Writer bind: implementation activity
// Shows the three steps: extract a+w1, apply f→(b,w2), combine logs w1<>w2.
// w1 (first log fragment) flows AROUND apply directly to combine — it must not be lost.

package WriterBindImpl {
    private import FpDiagram::*;

    item def a;
    item def b;
    item def w;

    action def ExtractPair {
        in  wa {
            @FpNodePresentation {
                :>> typeLabel = "(a, w1)";
            }
        }
        out a_val : a;
        out w1    : w;         // first log fragment, bypasses apply
    }

    action def ApplyF {
        in  a_val : a;
        in  f {
            @FpNodePresentation {
                :>> typeLabel = "a ⟶ (b, w2)";
            }
        }
        out b_val : b;
        out w2    : w;         // second log fragment, produced by f(a)
    }

    action def CombineLogs {
        in  b_val  : b;
        in  w1     : w;        // from extract — NOT from apply
        in  w2     : w;        // from apply
        out result {
            @FpNodePresentation {
                :>> typeLabel = "(b, w1<>w2)";
            }
        }
    }

    action def WriterBindProcess {
        item wa {
            out value;
            @FpNodePresentation {
                :>> label = "(a, w1)";
                :>> role = "type";
                :>> tooltip = "(a, w1) — result a paired with the first log fragment w1";
            }
        }
        item f {
            out value;
            @FpNodePresentation {
                :>> label = "a ⟶ (b, w2)";
                :>> role = "hof";
                :>> tooltip = "(a ⟶ (b, w2)) — the continuation; produces result b AND a new log fragment w2";
            }
        }
        action extract : ExtractPair {
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = "Pattern-match the pair: extract a (for f) and w1 (for the log combiner)";
            }
        }
        item a_val   : a {
            inout value : a;
            @FpNodePresentation {
                :>> role = "value";
                :>> tooltip = "a — the value to pass to f";
            }
        }
        item w1      : w {              // first log fragment: bypasses f
            inout value : w;
            @FpNodePresentation {
                :>> role = "value";
                :>> tooltip = "w — the first log fragment. Flows DIRECTLY to combine, bypassing apply. It must not be dropped.";
            }
        }
        action apply   : ApplyF {
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = "Apply f(a): produces (b, w2) — the result value b and a new log fragment w2";
            }
        }
        item b_val   : b {
            inout value : b;
            @FpNodePresentation {
                :>> role = "value";
                :>> tooltip = "b — the result value from f(a)";
            }
        }
        item w2      : w {              // second log fragment: produced by f
            inout value : w;
            @FpNodePresentation {
                :>> role = "value";
                :>> tooltip = "w — the second log fragment, produced by f(a). Combined with w1 from the first step.";
            }
        }
        action combine : CombineLogs {
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = "Return (b, w1 <> w2) — result b with both log fragments combined using monoid append";
            }
        }
        item result {
            in value;
            @FpNodePresentation {
                :>> label = "(b, w1<>w2)";
                :>> role = "type";
                :>> tooltip = "(b, w1<>w2) — the final result: value b and the complete accumulated log";
            }
        }

        flow from wa.value to extract.wa;
        flow from extract.a_val to a_val.value;
        flow from extract.w1 to w1.value;        // w1 flows around apply to combine
        flow from a_val.value to apply.a_val;
        flow from f.value to apply.f;
        flow from apply.b_val to b_val.value;
        flow from apply.w2 to w2.value;
        flow from b_val.value to combine.b_val;
        flow from w1.value to combine.w1;   // w1 meets w2 here
        flow from w2.value to combine.w2;
        flow from combine.result to result.value;

        first extract then apply;
        first apply then combine;
    }
    view diagram : FpActivityView {
        @FpViewPresentation {
            :>> name = "bind";
        }
        doc /*Writer bind: extract a+w1, apply f→(b,w2), combine logs w1<>w2 — also called: flatMap, >>=*/
        expose WriterBindProcess;
        render fpActivityDiagram;
    }
}

