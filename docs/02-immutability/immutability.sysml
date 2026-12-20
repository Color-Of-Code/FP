package Immutability {
    private import FpDiagram::*;

    part def SharedLists {
        part xs : "List" {
            @FpNodePresentation {
                :>> role = "value";
                :>> laneId = "original";
                :>> laneLabel = "Original list";
                :>> laneOrder = "0";
                :>> laneMemberOrder = "2";
            }
        }
        part ys : "List" {
            @FpNodePresentation {
                :>> role = "value";
                :>> laneId = "prepend";
                :>> laneLabel = "After prepending 0";
                :>> laneOrder = "1";
                :>> laneMemberOrder = "0";
            }
        }
        part head : "0" {
            @FpNodePresentation {
                :>> role = "value";
                :>> laneId = "prepend";
                :>> laneLabel = "After prepending 0";
                :>> laneOrder = "1";
                :>> laneMemberOrder = "1";
            }
        }
        part shared : "[1, 2, 3]" {
            @FpNodePresentation {
                :>> role = "value";
                :>> tooltip = "The whole original list and the tail of the new list are the same cells.";
                :>> laneId = "prepend";
                :>> laneLabel = "After prepending 0";
                :>> laneOrder = "1";
                :>> laneMemberOrder = "2";
            }
        }

        connection connect xs to shared : "head";
        connection connect ys to head;
        connection connect head to shared : "tail";
    }

    view diagram : FpIbdView {
        @FpViewPresentation {
            :>> alignLaneColumns = "true";
        }
        doc /* Prepending reuses the original list tail */
        expose SharedLists;
        render fpIbdDiagram;
    }
}
