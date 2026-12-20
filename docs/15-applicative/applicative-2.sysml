// SysML v2 — applicative: fmap (for comparison) and pure

package ApplicativeFmapPure {
    private import FpDiagram::*;

    item def Fa;
    item def Fb;
    item def a;

    action def FmapOp {
        in  f {  // plain function, HOF input
            @FpNodePresentation {
                :>> typeLabel = "a ⟶ b";
            }
        }
        in  fa : Fa;          // wrapped argument
        out fb : Fb;          // result in context
    }

    action def PureOp {
        in  x  : a;   // plain value
        out fa : Fa;  // lifted into context
    }

    action def FmapProcess {
        item f {  // plain function, NOT wrapped
            out value;
            @FpNodePresentation {
                :>> label = "a ⟶ b";
                :>> role = "hof";
                :>> tooltip = "(a ⟶ b) — a plain function (contrast: Applicative wraps the function too)";
            }
        }
        item Fa   : Fa {          // value in context
            out value : Fa;
            @FpNodePresentation {
                :>> role = "type";
                :>> tooltip = "Fa — value inside context F";
            }
        }
        action fmapF : FmapOp {
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = "fmap: lifts a plain function into the functor";
            }
        }
        item Fb   : Fb {          // result in context
            in value : Fb;
            @FpNodePresentation {
                :>> role = "type";
                :>> tooltip = "Fb — result inside context F";
            }
        }

        flow from f.value to fmapF.f;
        flow from Fa.value to fmapF.fa;
        flow from fmapF.fb to Fb.value;
    }

    action def PureProcess {
        item x  : a { out value : a; }    // plain value
        action pur : PureOp;
        item Fa : Fa {   // lifted into context
            in value : Fa;
            @FpNodePresentation {
                :>> role = "type";
                :>> tooltip = "Fa — value inside context F";
            }
        }

        flow from x.value to pur.x;
        flow from pur.fa to Fa.value;
    }
    view diagram : FpActivityView {
        @FpViewPresentation {
            :>> name = "fmap";
        }
        doc /*fmap :: (a ⟶ b) ⟶ Fa ⟶ Fb  |  pure :: a ⟶ Fa*/
        expose FmapProcess;
        render fpActivityDiagram;
    }
}

