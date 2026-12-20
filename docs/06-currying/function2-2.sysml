package Function2Currying {
    private import FpDiagram::*;

    action def Curry {
        in function {
            @FpNodePresentation {
                :>> typeLabel = "(a, b) ⟶ c";
            }
        }
        out _ {
            @FpNodePresentation {
                :>> typeLabel = "a ⟶ (b ⟶ c)";
                :>> label = "";
            }
        }
    }
    action def ApplyFirst {
        in function {
            @FpNodePresentation {
                :>> typeLabel = "a ⟶ (b ⟶ c)";
            }
        }
        in a {
            @FpNodePresentation {
                :>> typeLabel = "a";
            }
        }
        out _ {
            @FpNodePresentation {
                :>> typeLabel = "b ⟶ c";
                :>> label = "";
            }
        }
    }
    action def ApplySecond {
        in function {
            @FpNodePresentation {
                :>> typeLabel = "b ⟶ c";
            }
        }
        in b {
            @FpNodePresentation {
                :>> typeLabel = "b";
            }
        }
        out _ {
            @FpNodePresentation {
                :>> typeLabel = "c";
                :>> label = "";
            }
        }
    }

    action def Currying {
        item pairFunction {
            @FpNodePresentation {
                :>> label = "f : (a, b) ⟶ c";
                :>> role = "hof";
                :>> tooltip = "One argument: the input is a pair.";
                :>> laneId = "build";
                :>> laneLabel = "Curry the function";
                :>> laneOrder = "0";
                :>> laneMemberOrder = "0";
            }
        }
        action curry : Curry {
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = "Currying changes the call shape; it supplies no values.";
                :>> laneId = "build";
                :>> laneLabel = "Curry the function";
                :>> laneOrder = "0";
                :>> laneMemberOrder = "1";
            }
        }
        item curriedFunction {
            @FpNodePresentation {
                :>> label = "curry(f) : a ⟶ (b ⟶ c)";
                :>> role = "hof";
                :>> tooltip = "The curried function takes a first, then returns a function for b.";
                :>> laneId = "build";
                :>> laneLabel = "Curry the function";
                :>> laneOrder = "0";
                :>> laneMemberOrder = "2";
            }
        }
        item a {
            @FpNodePresentation {
                :>> label = "a";
                :>> role = "value";
                :>> laneId = "first";
                :>> laneLabel = "Call 1";
                :>> laneOrder = "1";
                :>> laneMemberOrder = "0";
            }
        }
        action applyFirst : ApplyFirst {
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = "Call the curried function with a.";
                :>> laneId = "first";
                :>> laneLabel = "Call 1";
                :>> laneOrder = "1";
                :>> laneMemberOrder = "2";
            }
        }
        item partialFunction {
            @FpNodePresentation {
                :>> label = "b ⟶ c";
                :>> role = "hof";
                :>> tooltip = "The first call returns this function for the second call.";
                :>> laneId = "first";
                :>> laneLabel = "Call 1";
                :>> laneOrder = "1";
                :>> laneMemberOrder = "3";
            }
        }
        item b {
            @FpNodePresentation {
                :>> label = "b";
                :>> role = "value";
                :>> laneId = "second";
                :>> laneLabel = "Call 2";
                :>> laneOrder = "2";
                :>> laneMemberOrder = "0";
            }
        }
        action applySecond : ApplySecond {
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = "Call the returned function with b.";
                :>> laneId = "second";
                :>> laneLabel = "Call 2";
                :>> laneOrder = "2";
                :>> laneMemberOrder = "3";
            }
        }
        item result {
            @FpNodePresentation {
                :>> label = "c";
                :>> role = "value";
                :>> laneId = "second";
                :>> laneLabel = "Call 2";
                :>> laneOrder = "2";
                :>> laneMemberOrder = "4";
            }
        }

        flow from pairFunction to curry;
        flow from curry to curriedFunction;
        flow from curriedFunction to applyFirst;
        flow from a to applyFirst;
        flow from applyFirst to partialFunction;
        flow from partialFunction to applySecond;
        flow from b to applySecond;
        flow from applySecond to result;
    }

    view diagram : FpActivityView {
        @FpViewPresentation {
            :>> alignLaneColumns = "true";
        }
        doc /*Currying changes (a, b) ⟶ c into a ⟶ (b ⟶ c); call 1 returns a b ⟶ c function for call 2*/
        expose Currying;
        render fpActivityDiagram;
    }
}
