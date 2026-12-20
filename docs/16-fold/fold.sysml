// SysML v2 — fold activity diagram
// Concept: fold :: (b ⟶ a ⟶ b) ⟶ b ⟶ List<a> ⟶ b
// Diagram type: activity — shows data token flow through repeated application of f

package FoldActivity {
    private import FpDiagram::*;

    item def B;
    item def a;
    item def b;

    // ── action signatures ──────────────────────────────────────────────────
    action def ApplyStep {
        in  b    : b;               // accumulator
        in  a    : a;               // current element
        in  f {  // combiner fn, HOF input
            @FpNodePresentation {
                :>> typeLabel = "b ⟶ a ⟶ b";
            }
        }
        out bOut : B;
    }

    // Same inputs as ApplyStep, with the element pin placed left of the accumulator.
    action def ApplyLastStep {
        in  a    : a;
        in  b    : b;
        in  f {
            @FpNodePresentation {
                :>> typeLabel = "b ⟶ a ⟶ b";
            }
        }
        out bOut : B;
    }

    // ── main activity ──────────────────────────────────────────────────────
    action def FoldProcess {
        // HOF input: the combiner function — flows in as a data token
        item f {  // combiner fn, HOF input
            out value;
            @FpNodePresentation {
                :>> label = "b ⟶ a ⟶ b";
                :>> role = "hof";
                :>> tooltip = "(b ⟶ a ⟶ b) — the combining function, passed as a token (HOF input)";
            }
        }

        // initial accumulator and list elements
        item b0 : b {  // initial accumulator
            out value : b;
            @FpNodePresentation {
                :>> role = "value";
            }
        }
        item a1 : a {  // first element
            out value : a;
            @FpNodePresentation {
                :>> role = "value";
            }
        }
        item a2 : a {
            out value : a;
            @FpNodePresentation {
                :>> role = "value";
            }
        }
        item a3 : a {
            out value : a;
            @FpNodePresentation {
                :>> role = "value";
            }
        }

        // step actions — each applies f to accumulator + next element
        action step1 : ApplyStep {
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = "Apply f to b0 and a1 → b1";
            }
        }
        action step2 : ApplyStep {
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = "Apply f to b1 and a2 → b2";
            }
        }
        action step3 : ApplyLastStep {
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = "Apply f to b2 and a3 → b3 (final result)";
            }
        }

        // intermediate and final accumulator values
        item b1 : b {
            inout value : b;
            @FpNodePresentation {
                :>> role = "value";
            }
        }
        item b2 : b {
            inout value : b;
            @FpNodePresentation {
                :>> role = "value";
            }
        }
        item b3 : b {  // fold result
            in value : b;
            @FpNodePresentation {
                :>> role = "value";
            }
        }

        // data flows: object tokens flow into actions and out as results
        flow from f.value to step1.f;
        flow from b0.value to step1.b;
        flow from a1.value to step1.a;
        flow from step1.bOut to b1.value;

        flow from f.value to step2.f;
        flow from b1.value to step2.b;
        flow from a2.value to step2.a;
        flow from step2.bOut to b2.value;

        flow from f.value to step3.f;
        flow from a3.value to step3.a;
        flow from b2.value to step3.b;
        flow from step3.bOut to b3.value;

        // control flow: steps execute sequentially
        first step1 then step2;
        first step2 then step3;
    }
    view diagram : FpActivityView {
        @FpViewPresentation {
            :>> name = "fold";
            :>> direction = "TB";
        }
        doc /*fold :: (b ⟶ a ⟶ b) ⟶ b ⟶ List<a> ⟶ b*/
        expose FoldProcess;
        render fpActivityDiagram;
    }
}

