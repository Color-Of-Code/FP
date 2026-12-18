package ImmutabilityMotivation {
    private import FpDiagram::*;

    action def Comparison {
        #FpNodePresentation { role = "value"; tooltip = "Alias a refers to the same mutable user as b."; laneId = "mutation"; laneLabel = "Mutation"; laneOrder = "0"; laneMemberOrder = "0"; }
        item mutA : "a";
        #FpNodePresentation { role = "value"; tooltip = "Alias b refers to the same mutable user as a."; laneId = "mutation"; laneLabel = "Mutation"; laneOrder = "0"; laneMemberOrder = "2"; }
        item mutB : "b";
        #FpNodePresentation { role = "type"; tooltip = "The shared record starts at age 30 and mutation changes it to 31."; laneId = "mutation"; laneLabel = "Mutation"; laneOrder = "0"; laneMemberOrder = "1"; }
        item mutatedUser : "User: age 30 → 31";

        #FpNodePresentation { role = "value"; tooltip = "Alias a still refers to the original user."; laneId = "update"; laneLabel = "Immutable update"; laneOrder = "1"; laneMemberOrder = "0"; }
        item copyA : "a";
        #FpNodePresentation { role = "value"; tooltip = "Alias b still refers to the original user."; laneId = "update"; laneLabel = "Immutable update"; laneOrder = "1"; laneMemberOrder = "2"; }
        item copyB : "b";
        #FpNodePresentation { role = "type"; tooltip = "The original user remains at age 30."; laneId = "update"; laneLabel = "Immutable update"; laneOrder = "1"; laneMemberOrder = "1"; }
        item original : "User: age 30";
        #FpNodePresentation { role = "value"; tooltip = "Only the new value has age 31."; laneId = "copy"; laneLabel = "New record"; laneOrder = "2"; laneMemberOrder = "1"; }
        item older : "older: age 31";

        flow from mutA to mutatedUser;
        flow from mutB to mutatedUser;
        flow from copyA to original;
        flow from copyB to original;
        flow from original to older : "copy";
    }

    #FpViewPresentation { alignLaneColumns = "true"; }
    view diagram : FpActivityView {
        doc /* Who still sees age 30? */
        expose Comparison;
        render fpActivityDiagram;
    }
}
