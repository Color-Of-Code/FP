package TransformerMotivation {
    private import FpDiagram::*;

    item def Input;
    item def Log;
    item def State;
    item def Value;

    action def ManualProcess {
        in  input : Input;
        in  'state' : State;
        in  log : Log;
        out result {
            @FpNodePresentation {
                :>> typeLabel = "Either Error (Value, State, Log)";
            }
        }
    }

    action def Step {
        in  value : Value;
        out result : Value;
    }

    action def Bind {
        in  ma {
            @FpNodePresentation {
                :>> typeLabel = "App a";
            }
        }
        in  f {
            @FpNodePresentation {
                :>> typeLabel = "a -> App b";
            }
        }
        out mb {
            @FpNodePresentation {
                :>> typeLabel = "App b";
            }
        }
    }

    action def RunStack {
        in  computation {
            @FpNodePresentation {
                :>> typeLabel = "App b";
            }
        }
        out result {
            @FpNodePresentation {
                :>> typeLabel = "Either Error (Value, State, Log)";
            }
        }
    }

    action def ThreadingComparison {
        item input : Input { out value : Input; }
        item 'state' : State { out value : State; }
        item log : Log { out value : Log; }
        action manual : ManualProcess {
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = "Manual code threads state and log and checks for failure at every step.";
            }
        }
        item manualResult {
            in value;
            @FpNodePresentation {
                :>> label = "Either Error (Value, State, Log)";
            }
        }

        item 'first' {
            out value;
            @FpNodePresentation {
                :>> label = "App a";
            }
        }
        item step {
            out value;
            @FpNodePresentation {
                :>> label = "Value -> App Value";
                :>> role = "hof";
                :>> tooltip = "Each step returns the same combined effect stack.";
            }
        }
        action 'bind' : Bind {
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = "bind threads the configured effects and short-circuits on failure.";
            }
        }
        item combined {
            inout value;
            @FpNodePresentation {
                :>> label = "App Value";
            }
        }
        action run : RunStack;
        item stackResult {
            in value;
            @FpNodePresentation {
                :>> label = "Either Error (Value, State, Log)";
            }
        }

        flow from input.value to manual.input;
        flow from 'state'.value to manual.'state';
        flow from log.value to manual.log;
        flow from manual.result to manualResult.value;
        flow from 'first'.value to 'bind'.ma;
        flow from step.value to 'bind'.f;
        flow from 'bind'.mb to combined.value;
        flow from combined.value to run.computation;
        flow from run.result to stackResult.value;
    }

    view diagram : FpActivityView {
        @FpViewPresentation {
            :>> name = "transformers";
            :>> direction = "LR";
        }
        doc /*transformer motivation*/
        expose ThreadingComparison;
        render fpActivityDiagram;
    }
}
