package TransformerMotivation {
    private import FpDiagram::*;

    action def ManualProcess {
        in  input : Input;
        in  state : State;
        in  log : Log;
        out result : "Either Error (Value, State, Log)";
    }

    action def Step {
        in  value : Value;
        out result : Value;
    }

    action def Bind {
        in  ma : "App a";
        in  f  : "a -> App b";
        out mb : "App b";
    }

    action def RunStack {
        in  computation : "App b";
        out result : "Either Error (Value, State, Log)";
    }

    action def ThreadingComparison {
        item input : Input;
        item state : State;
        item log : Log;
        action manual : ManualProcess {
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = "Manual code threads state and log and checks for failure at every step.";
            }
        }
        item manualResult : "Either Error (Value, State, Log)";

        item first : "App a";
        item step : "Value -> App Value" {
            @FpNodePresentation {
                :>> role = "hof";
                :>> tooltip = "Each step returns the same combined effect stack.";
            }
        }
        action bind : Bind {
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = "bind threads the configured effects and short-circuits on failure.";
            }
        }
        item combined : "App Value";
        action run : RunStack;
        item stackResult : "Either Error (Value, State, Log)";

        flow from input to manual;
        flow from state to manual;
        flow from log to manual;
        flow from manual to manualResult;
        flow from first to bind;
        flow from step to bind;
        flow from bind to combined;
        flow from combined to run;
        flow from run to stackResult;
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
