package EquationalReasoningMotivation {
    private import FpDiagram::*;

    action def Tick {
        in before : Counter;
        out after : Counter;
        out result : Int;
    }

    action def StatefulCalls {
        #FpNodePresentation { role = "value"; tooltip = "The counter starts at zero for this run."; }
        item start : "counter 0";
        #FpNodePresentation { role = "function"; tooltip = "The first tick returns 1 and leaves the counter at 1."; }
        action tick1 : Tick;
        #FpNodePresentation { role = "function"; tooltip = "The second tick starts from counter 1, returns 2, and leaves the counter at 2."; }
        action tick2 : Tick;
        #FpNodePresentation { role = "value"; tooltip = "The final counter value is 2."; }
        item finish : "counter 2";
        #FpNodePresentation { role = "function"; tooltip = "Both tick results are added: 1 + 2."; }
        item add : "+";
        #FpNodePresentation { role = "value"; tooltip = "The sum is 3."; }
        item sum : "sum 3";

        flow from start to tick1 : "0";
        flow from tick1 to tick2 : "1";
        flow from tick2 to finish : "2";
        flow from tick1 to add : "1";
        flow from tick2 to add : "2";
        flow from add to sum;
    }

    view diagram : FpActivityView {
        doc /* tick() + tick() threads the counter and adds both results */
        expose StatefulCalls;
        render fpActivityDiagram;
    }
}
