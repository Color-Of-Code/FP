package ImmutabilityMotivation {
    private import FpDiagram::*;

    action def Comparison {
        item mutA {
            out value;
            @FpNodePresentation {
                :>> label = "a";
                :>> role = "value";
                :>> tooltip = "Alias a refers to the same mutable user as b.";
                :>> laneId = "mutation";
                :>> laneLabel = "Mutation";
                :>> laneOrder = "0";
                :>> laneMemberOrder = "0";
            }
        }
        item mutB {
            out value;
            @FpNodePresentation {
                :>> label = "b";
                :>> role = "value";
                :>> tooltip = "Alias b refers to the same mutable user as a.";
                :>> laneId = "mutation";
                :>> laneLabel = "Mutation";
                :>> laneOrder = "0";
                :>> laneMemberOrder = "2";
            }
        }
        item mutatedUser {
            in value;
            @FpNodePresentation {
                :>> label = "User: age 30 → 31";
                :>> role = "type";
                :>> tooltip = "The shared record starts at age 30 and mutation changes it to 31.";
                :>> laneId = "mutation";
                :>> laneLabel = "Mutation";
                :>> laneOrder = "0";
                :>> laneMemberOrder = "1";
            }
        }

        item copyA {
            out value;
            @FpNodePresentation {
                :>> label = "a";
                :>> role = "value";
                :>> tooltip = "Alias a still refers to the original user.";
                :>> laneId = "update";
                :>> laneLabel = "Immutable update";
                :>> laneOrder = "1";
                :>> laneMemberOrder = "0";
            }
        }
        item copyB {
            out value;
            @FpNodePresentation {
                :>> label = "b";
                :>> role = "value";
                :>> tooltip = "Alias b still refers to the original user.";
                :>> laneId = "update";
                :>> laneLabel = "Immutable update";
                :>> laneOrder = "1";
                :>> laneMemberOrder = "2";
            }
        }
        item original {
            inout value;
            @FpNodePresentation {
                :>> label = "User: age 30";
                :>> role = "type";
                :>> tooltip = "The original user remains at age 30.";
                :>> laneId = "update";
                :>> laneLabel = "Immutable update";
                :>> laneOrder = "1";
                :>> laneMemberOrder = "1";
            }
        }
        item older {
            in value;
            @FpNodePresentation {
                :>> label = "older: age 31";
                :>> role = "value";
                :>> tooltip = "Only the new value has age 31.";
                :>> laneId = "copy";
                :>> laneLabel = "New record";
                :>> laneOrder = "2";
                :>> laneMemberOrder = "1";
            }
        }

        flow from mutA.value to mutatedUser.value;
        flow from mutB.value to mutatedUser.value;
        flow from copyA.value to original.value;
        flow from copyB.value to original.value;
        flow from original.value to older.value { @FpEdgePresentation { :>> label = "copy"; } }
    }

    view diagram : FpActivityView {
        @FpViewPresentation {
            :>> alignLaneColumns = "true";
        }
        doc /* Who still sees age 30? */
        expose Comparison;
        render fpActivityDiagram;
    }
}
