package FunctionTotality {
    private import FpDiagram::*;

    action def Comparison {
        item zero {
            out value;
            @FpNodePresentation {
                :>> label = "x = 0";
                :>> role = "value";
                :>> laneId = "doubleInputs";
                :>> laneLabel = "Input x";
                :>> laneOrder = "0";
            }
        }
        item twiceZero {
            in value;
            @FpNodePresentation {
                :>> label = "0";
                :>> role = "value";
                :>> laneId = "doubleResults";
                :>> laneLabel = "double x (total)";
                :>> laneOrder = "1";
            }
        }
        item divisorZero {
            @FpNodePresentation {
                :>> label = "x = 0";
                :>> role = "value";
                :>> laneId = "divisors";
                :>> laneLabel = "Input x";
                :>> laneOrder = "2";
            }
        }

        item one {
            out value;
            @FpNodePresentation {
                :>> label = "x = 1";
                :>> role = "value";
                :>> laneId = "doubleInputs";
            }
        }
        item twiceOne {
            in value;
            @FpNodePresentation {
                :>> label = "2";
                :>> role = "value";
                :>> laneId = "doubleResults";
            }
        }
        item divisorOne {
            out value;
            @FpNodePresentation {
                :>> label = "x = 1";
                :>> role = "value";
                :>> laneId = "divisors";
            }
        }
        item divideByOne {
            in value;
            @FpNodePresentation {
                :>> label = "2";
                :>> role = "value";
                :>> laneId = "quotients";
                :>> laneLabel = "2 div x (partial)";
                :>> laneOrder = "3";
                :>> laneMemberOrder = "1";
            }
        }

        item two {
            out value;
            @FpNodePresentation {
                :>> label = "x = 2";
                :>> role = "value";
                :>> laneId = "doubleInputs";
            }
        }
        item twiceTwo {
            in value;
            @FpNodePresentation {
                :>> label = "4";
                :>> role = "value";
                :>> laneId = "doubleResults";
            }
        }
        item divisorTwo {
            out value;
            @FpNodePresentation {
                :>> label = "x = 2";
                :>> role = "value";
                :>> laneId = "divisors";
            }
        }
        item divideByTwo {
            in value;
            @FpNodePresentation {
                :>> label = "1";
                :>> role = "value";
                :>> laneId = "quotients";
                :>> laneMemberOrder = "2";
            }
        }

        flow from zero.value to twiceZero.value;
        flow from one.value to twiceOne.value;
        flow from two.value to twiceTwo.value;
        flow from divisorOne.value to divideByOne.value;
        flow from divisorTwo.value to divideByTwo.value;
    }

    view diagram : FpActivityView {
        @FpViewPresentation {
            :>> direction = "TB";
            :>> alignLaneColumns = "true";
        }
        doc /* On inputs 0, 1 and 2, double is total but 2 div x is undefined at 0 */
        expose Comparison;
        render fpActivityDiagram;
    }
}
