package Newtype {
    private import FpDiagram::*;

    part def Age;
    part def Int;
    part def Kg;
    part def Year;

    part def WrappedMeasures {
        part raw : Int {
            @FpNodePresentation {
                :>> role = "type";
                :>> tooltip = "All wrappers share the same runtime representation.";
            }
        }
        part age : Age {
            @FpNodePresentation {
                :>> role = "type";
                :>> tooltip = "Distinct from Year and Kg at compile time.";
            }
        }
        part year : Year;
        part kg : Kg;

        connection connect raw to age { @FpEdgePresentation { :>> label = "wrap / coerce (zero-cost)"; } }
        connection connect raw to year { @FpEdgePresentation { :>> label = "wrap / coerce (zero-cost)"; } }
        connection connect raw to kg { @FpEdgePresentation { :>> label = "wrap / coerce (zero-cost)"; } }
    }

    view diagram : FpIbdView {
        doc /* Newtypes distinguish types without changing representation */
        expose WrappedMeasures;
        render fpIbdDiagram;
    }
}
