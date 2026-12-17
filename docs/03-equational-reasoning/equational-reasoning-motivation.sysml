package EquationalReasoningMotivation {
    private import FpDiagram::*;

    part def StatefulCalls {
        #FpNodePresentation { role = "value"; tooltip = "The shared counter starts at zero."; }
        part c0 : "counter = 0";
        #FpNodePresentation { role = "value"; tooltip = "The first call returns 1 and changes the counter to 1."; }
        part t1 : "1; counter = 1";
        #FpNodePresentation { role = "value"; tooltip = "The second call returns 2 and changes the counter to 2."; }
        part t2 : "2; counter = 2";
        #FpNodePresentation { role = "value"; tooltip = "Adding the two returned values gives 3."; }
        part sum : "3";

        connection connect c0 to t1 : "tick()";
        connection connect t1 to t2 : "tick()";
        connection connect t2 to sum : "+";
    }

    view diagram : FpIbdView {
        doc /* Repeated stateful calls return different values */
        expose StatefulCalls;
        render fpIbdDiagram;
    }
}
