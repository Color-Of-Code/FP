package Immutability {
    private import FpDiagram::*;

    part def SharedLists {
        part xs {
            @FpNodePresentation {
                :>> typeLabel = "List";
                :>> role = "value";
                :>> laneId = "original";
                :>> laneLabel = "Original list";
                :>> laneOrder = "0";
                :>> laneMemberOrder = "2";
            }
        }
        part ys {
            @FpNodePresentation {
                :>> typeLabel = "List";
                :>> role = "value";
                :>> laneId = "prepend";
                :>> laneLabel = "After prepending 0";
                :>> laneOrder = "1";
                :>> laneMemberOrder = "0";
            }
        }
        part head {
            @FpNodePresentation {
                :>> typeLabel = "0";
                :>> role = "value";
                :>> laneId = "prepend";
                :>> laneLabel = "After prepending 0";
                :>> laneOrder = "1";
                :>> laneMemberOrder = "1";
            }
        }
        part shared {
            @FpNodePresentation {
                :>> typeLabel = "[1, 2, 3]";
                :>> role = "value";
                :>> tooltip = "The whole original list and the tail of the new list are the same cells.";
                :>> laneId = "prepend";
                :>> laneLabel = "After prepending 0";
                :>> laneOrder = "1";
                :>> laneMemberOrder = "2";
            }
        }

        connection connect xs to shared { @FpEdgePresentation { :>> label = "head"; } }
        connection connect ys to head;
        connection connect head to shared { @FpEdgePresentation { :>> label = "tail"; } }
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
