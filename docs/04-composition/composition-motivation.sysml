package CompositionLaws {
    private import FpDiagram::*;

    item def Int;

    action def IntFunction {
        in input : Int {
            @FpNodePresentation { :>> label = ""; }
        }
        out result : Int {
            @FpNodePresentation { :>> label = ""; }
        }
    }

    action def Associativity {
        item initialThree {
            out value : Int;
            @FpNodePresentation {
                :>> label = "3";
                :>> role = "value";
                :>> laneId = "firstPair";
                :>> laneLabel = "Package the first two steps";
                :>> laneOrder = "0";
                :>> laneMemberOrder = "0";
            }
        }
        action add1ThenDouble : IntFunction {
            @FpNodePresentation {
                :>> role = "function";
                :>> laneId = "firstPair";
                :>> laneMemberOrder = "1";
            }
        }
        item eight {
            inout value : Int;
            @FpNodePresentation {
                :>> label = "8";
                :>> role = "value";
                :>> laneId = "firstPair";
                :>> laneMemberOrder = "2";
            }
        }
        action square : IntFunction {
            @FpNodePresentation {
                :>> role = "function";
                :>> laneId = "firstPair";
                :>> laneMemberOrder = "3";
            }
        }
        item firstResult {
            in value : Int;
            @FpNodePresentation {
                :>> label = "64";
                :>> role = "value";
                :>> laneId = "firstPair";
                :>> laneMemberOrder = "4";
            }
        }

        item otherThree {
            out value : Int;
            @FpNodePresentation {
                :>> label = "3";
                :>> role = "value";
                :>> laneId = "lastPair";
                :>> laneLabel = "Package the last two steps";
                :>> laneOrder = "1";
                :>> laneMemberOrder = "0";
            }
        }
        action add1 : IntFunction {
            @FpNodePresentation {
                :>> role = "function";
                :>> laneId = "lastPair";
                :>> laneMemberOrder = "1";
            }
        }
        item four {
            inout value : Int;
            @FpNodePresentation {
                :>> label = "4";
                :>> role = "value";
                :>> laneId = "lastPair";
                :>> laneMemberOrder = "2";
            }
        }
        action doubleThenSquare : IntFunction {
            @FpNodePresentation {
                :>> role = "function";
                :>> laneId = "lastPair";
                :>> laneMemberOrder = "3";
            }
        }
        item secondResult {
            in value : Int;
            @FpNodePresentation {
                :>> label = "64";
                :>> role = "value";
                :>> laneId = "lastPair";
                :>> laneMemberOrder = "4";
            }
        }

        flow from initialThree.value to add1ThenDouble.input;
        flow from add1ThenDouble.result to eight.value;
        flow from eight.value to square.input;
        flow from square.result to firstResult.value;

        flow from otherThree.value to add1.input;
        flow from add1.result to four.value;
        flow from four.value to doubleThenSquare.input;
        flow from doubleThenSquare.result to secondResult.value;
    }

    view diagram : FpActivityView {
        @FpViewPresentation {
            :>> alignLaneColumns = "true";
        }
        doc /* Two ways to package the same three steps */
        expose Associativity;
        render fpActivityDiagram;
    }
}
