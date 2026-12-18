package HigherOrderFunctions {
    private import FpDiagram::*;

    action def Adder {
        in n : Int;
        out _ : "Int ⟶ Int";
    }
    action def Apply {
        in function : "Int ⟶ Int";
        in value : Int;
        out _ : Int;
    }

    action def AdderExample {
        #FpNodePresentation { role = "value"; laneId = "build"; laneLabel = "Build the function"; laneOrder = "0"; laneMemberOrder = "0"; }
        item five : "5";
        #FpNodePresentation { role = "function"; tooltip = "Adder takes an integer and returns a function."; laneId = "build"; laneLabel = "Build the function"; laneOrder = "0"; laneMemberOrder = "1"; }
        action adder : Adder;
        #FpNodePresentation { role = "hof"; tooltip = "The returned function retains the value 5."; laneId = "build"; laneLabel = "Build the function"; laneOrder = "0"; laneMemberOrder = "2"; }
        item add5 : "add5: x ↦ x + 5";
        #FpNodePresentation { role = "value"; laneId = "call"; laneLabel = "Call the function"; laneOrder = "1"; laneMemberOrder = "2"; }
        item three : "3";
        #FpNodePresentation { role = "function"; tooltip = "Apply the returned function to 3."; laneId = "call"; laneLabel = "Call the function"; laneOrder = "1"; laneMemberOrder = "3"; }
        action apply : Apply;
        #FpNodePresentation { role = "value"; laneId = "call"; laneLabel = "Call the function"; laneOrder = "1"; laneMemberOrder = "4"; }
        item eight : "8";

        flow from five to adder;
        flow from adder to add5;
        flow from add5 to apply;
        flow from three to apply;
        flow from apply to eight;
    }

    #FpViewPresentation { alignLaneColumns = "true"; }
    view diagram : FpActivityView {
        doc /* adder 5 returns add5: x ↦ x + 5, which gives 8 for input 3 */
        expose AdderExample;
        render fpActivityDiagram;
    }
}
