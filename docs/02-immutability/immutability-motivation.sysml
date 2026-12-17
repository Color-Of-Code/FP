package ImmutabilityMotivation {
    private import FpDiagram::*;

    part def Comparison {
        #FpNodePresentation { role = "value"; tooltip = "Aliases A and B both point to the shared mutable user."; }
        part mutAB : "A, B";
        #FpNodePresentation { role = "type"; tooltip = "Mutation changes the shared user's age to 31."; }
        part mutUser : "User age 31";

        #FpNodePresentation { role = "value"; tooltip = "Aliases A and B still point to the original value."; }
        part updAB : "A, B";
        #FpNodePresentation { role = "type"; tooltip = "The original value remains unchanged."; }
        part original : "User age 30";
        #FpNodePresentation { role = "function"; tooltip = "The update uses the original to make a separate value."; }
        part update : "with age=31";
        #FpNodePresentation { role = "type"; tooltip = "The update creates a separate value."; }
        part updated : "User age 31";

        connection connect mutAB to mutUser : "both see";
        connection connect updAB to original : "original";
        connection connect original to update : "input";
        connection connect update to updated : "new value";
    }

    view diagram : FpIbdView {
        doc /* Mutation and immutable update preserve different versions */
        expose Comparison;
        render fpIbdDiagram;
    }
}
