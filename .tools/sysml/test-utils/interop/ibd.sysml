package PortableStructure {
    private import FpDiagram::*;

    part def Board {
        part component {
            @FpNodePresentation {
                :>> tooltip = "A component of the board";
            }
        }
    }

    view diagram : FpIbdView {
        doc /* Portable structure */
        expose Board;
        render FpDiagram::fpIbdDiagram;
    }
}
