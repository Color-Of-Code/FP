package FunctionTotality {
    private import FpDiagram::*;

    action def Comparison {
        item zero : "x = 0" {
            @FpNodePresentation {
                :>> role = "value";
                :>> laneId = "input0";
                :>> laneLabel = "Input 0";
                :>> laneOrder = "0";
                :>> laneMemberOrder = "1";
            }
        }
        item twiceZero : "0" {
            @FpNodePresentation {
                :>> role = "value";
                :>> laneId = "input0";
                :>> laneLabel = "Input 0";
                :>> laneOrder = "0";
                :>> laneMemberOrder = "0";
            }
        }
        item missing : "undefined" {
            @FpNodePresentation {
                :>> role = "value";
                :>> laneId = "input0";
                :>> laneLabel = "Input 0";
                :>> laneOrder = "0";
                :>> laneMemberOrder = "2";
            }
        }

        item one : "x = 1" {
            @FpNodePresentation {
                :>> role = "value";
                :>> laneId = "input1";
                :>> laneLabel = "Input 1";
                :>> laneOrder = "1";
                :>> laneMemberOrder = "1";
            }
        }
        item twiceOne : "2" {
            @FpNodePresentation {
                :>> role = "value";
                :>> laneId = "input1";
                :>> laneLabel = "Input 1";
                :>> laneOrder = "1";
                :>> laneMemberOrder = "0";
            }
        }
        item divideByOne : "2" {
            @FpNodePresentation {
                :>> role = "value";
                :>> laneId = "input1";
                :>> laneLabel = "Input 1";
                :>> laneOrder = "1";
                :>> laneMemberOrder = "2";
            }
        }

        item two : "x = 2" {
            @FpNodePresentation {
                :>> role = "value";
                :>> laneId = "input2";
                :>> laneLabel = "Input 2";
                :>> laneOrder = "2";
                :>> laneMemberOrder = "1";
            }
        }
        item twiceTwo : "4" {
            @FpNodePresentation {
                :>> role = "value";
                :>> laneId = "input2";
                :>> laneLabel = "Input 2";
                :>> laneOrder = "2";
                :>> laneMemberOrder = "0";
            }
        }
        item divideByTwo : "1" {
            @FpNodePresentation {
                :>> role = "value";
                :>> laneId = "input2";
                :>> laneLabel = "Input 2";
                :>> laneOrder = "2";
                :>> laneMemberOrder = "2";
            }
        }

        flow from zero to twiceZero : "double x";
        flow from zero to missing : "2 div x";
        flow from one to twiceOne : "double x";
        flow from one to divideByOne : "2 div x";
        flow from two to twiceTwo : "double x";
        flow from two to divideByTwo : "2 div x";
    }

    view diagram : FpActivityView {
        @FpViewPresentation {
            :>> alignLaneColumns = "true";
        }
        doc /* On inputs 0, 1 and 2, double is total but 2 div x is undefined at 0 */
        expose Comparison;
        render fpActivityDiagram;
    }
}
