// SysML v2 — functor IBD: type signature
// fmap :: (a ⟶ b) ⟶ Fa ⟶ Fb

package FunctorSignature {
    private import FpDiagram::*;

    part def Fa;
    part def Fb;
    part def FmapOp;

    part def FmapContext {
        // inputs
        part f_val {  // plain function, HOF argument
            @FpNodePresentation {
                :>> typeLabel = "a ⟶ b";
                :>> role = "hof";
                :>> tooltip = "(a ⟶ b) — plain function, flowing in as a structural argument";
            }
        }
        part fa_val : Fa {          // value in context F
            @FpNodePresentation {
                :>> role = "type";
                :>> tooltip = "Fa — value inside the functor context";
            }
        }

        // the operation
        part fmap   : FmapOp {
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = "fmap: lifts a plain function to operate inside the functor";
            }
        }

        // output
        part fb_val : Fb {          // result in context F
            @FpNodePresentation {
                :>> role = "type";
                :>> tooltip = "Fb — result inside the same functor context";
            }
        }

        connection connect f_val  to fmap;
        connection connect fa_val to fmap;
        connection connect fmap   to fb_val;
    }
    view diagram : FpIbdView {
        doc /*fmap :: (a ⟶ b) ⟶ Fa ⟶ Fb*/
        expose FmapContext;
        render fpIbdDiagram;
    }
}

