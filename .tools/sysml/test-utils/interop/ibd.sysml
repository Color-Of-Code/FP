package PortableStructure {
    private import FpDiagram::*;

    part def Board {
        port input {
            in value : ScalarValues::Integer;
        }
        port output {
            out value : ScalarValues::Integer;
        }
        part component {
            port x {
                in value : ScalarValues::Integer;
            }
            port y {
                out value : ScalarValues::Integer;
            }
            @FpNodePresentation {
                :>> tooltip = "A component of the board";
            }
        }

        connection feed connect input to component.x {
            @FpEdgePresentation { :>> label = "feeds"; }
        }
        connection connect component.y to output;
    }

    view diagram : FpIbdView {
        doc /* Portable structure */
        expose Board;
        render FpDiagram::fpIbdDiagram;
    }
}
