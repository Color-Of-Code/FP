package Immutability {
    private import FpDiagram::*;

    part def SharedLists {
        #FpNodePresentation { role = "value"; tooltip = "The original list starts at its first cell."; }
        part xs : "xs";
        #FpNodePresentation { role = "value"; tooltip = "The new list starts at its new head."; }
        part ys : "ys";
        #FpNodePresentation { role = "type"; tooltip = "The new head stores 0."; }
        part zero : "0";
        #FpNodePresentation { role = "type"; tooltip = "The unchanged tail is grouped here; both lists share it."; }
        part tail : "[1, 2, 3]";

        connection connect xs to tail : "head";
        connection connect ys to zero : "head";
        connection connect zero to tail : "shared tail";
    }

    view diagram : FpIbdView {
        doc /* Prepending reuses the original list tail */
        expose SharedLists;
        render fpIbdDiagram;
    }
}
