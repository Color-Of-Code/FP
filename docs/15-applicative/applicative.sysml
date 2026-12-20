// SysML v2 — applicative <*> activity diagram
// Concept: (<*>) :: F(a ⟶ b) ⟶ Fa ⟶ Fb
// Diagram type: activity — wrapped function flows in as HOF token, applied to Fa

package ApplicativeActivity {
    private import FpDiagram::*;

    item def Fa;
    item def Fb;
    item def a;

    action def ApplyWrapped {
        in  fff {  // wrapped function, HOF input
            @FpNodePresentation {
                :>> typeLabel = "F(a ⟶ b)";
            }
        }
        in  fa  : Fa;             // wrapped argument
        out fb  : Fb;             // result in context
    }

    action def PureOp {
        in  x  : a;   // plain value
        out fa : Fa;  // lifted into context
    }

    action def ApplicativeProcess {
        // HOF input: the wrapped function flowing in as a data token
        item fff {  // wrapped function, HOF input
            out value;
            @FpNodePresentation {
                :>> label = "F(a ⟶ b)";
                :>> role = "hof";
                :>> tooltip = "F(a ⟶ b) — a function wrapped in context F, flowing in as a value (HOF)";
            }
        }
        item fa   : Fa {             // argument in same context
            out value : Fa;
            @FpNodePresentation {
                :>> role = "type";
                :>> tooltip = "Fa — the argument value, also wrapped in the same context F";
            }
        }

        action apStar : ApplyWrapped {
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = "(<*>) — applies the wrapped function to the wrapped argument";
            }
        }

        item fb   : Fb {             // result in context
            in value : Fb;
            @FpNodePresentation {
                :>> role = "type";
                :>> tooltip = "Fb — result in context F; same context shape as input";
            }
        }

        flow from fff.value to apStar.fff;
        flow from fa.value to apStar.fa;
        flow from apStar.fb to fb.value;
    }

    action def PureProcess {
        item x  : a { out value : a; }    // plain value
        action pur : PureOp;
        item fa : Fa {   // lifted into context
            in value : Fa;
            @FpNodePresentation {
                :>> role = "type";
                :>> tooltip = "Fa — the argument value, also wrapped in the same context F";
            }
        }

        flow from x.value to pur.x;
        flow from pur.fa to fa.value;
    }
    view diagram : FpActivityView {
        @FpViewPresentation {
            :>> name = "<*>";
        }
        doc /*Applicative: (<*>) :: F(a ⟶ b) ⟶ Fa ⟶ Fb*/
        expose ApplicativeProcess;
        render fpActivityDiagram;
    }
}

