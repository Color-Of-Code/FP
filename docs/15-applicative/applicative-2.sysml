// SysML v2 — applicative: fmap (for comparison) and pure

package ApplicativeFmapPure {
    private import FpDiagram::*;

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
            @FpNodePresentation {
                :>> label = "a ⟶ b";
                :>> role = "hof";
                :>> tooltip = "(a ⟶ b) — a plain function (contrast: Applicative wraps the function too)";
            }
        }
        item Fa   : Fa {          // value in context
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
            @FpNodePresentation {
                :>> role = "type";
                :>> tooltip = "Fb — result inside context F";
            }
        }

        flow from f    to fmapF;
        flow from Fa   to fmapF;
        flow from fmapF to Fb;
    }

    action def PureProcess {
        item x  : a;    // plain value
        action pur : PureOp;
        item Fa : Fa {   // lifted into context
            @FpNodePresentation {
                :>> role = "type";
                :>> tooltip = "Fa — value inside context F";
            }
        }

        flow from x   to pur;
        flow from pur to Fa;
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

