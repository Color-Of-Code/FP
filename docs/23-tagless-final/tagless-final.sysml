package TaglessFinal {
    private import FpDiagram::*;

    action def InterpretProduction {
        in  program {
            @FpNodePresentation {
                :>> typeLabel = "forall F. Algebra F => F Result";
            }
        }
        out result {
            @FpNodePresentation {
                :>> typeLabel = "IO Result";
            }
        }
    }

    action def InterpretTest {
        in  program {
            @FpNodePresentation {
                :>> typeLabel = "forall F. Algebra F => F Result";
            }
        }
        out result {
            @FpNodePresentation {
                :>> typeLabel = "State Log Result";
            }
        }
    }

    action def ProgramInterpretations {
        item program {
            out value;
            @FpNodePresentation {
                :>> label = "forall F. Algebra F => F Result";
                :>> role = "function";
                :>> tooltip = "One polymorphic program describes the required algebra, not a concrete effect.";
            }
        }
        action production : InterpretProduction {
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = "Choose IO-backed instances for production.";
            }
        }
        item ioResult {
            in value;
            @FpNodePresentation {
                :>> label = "IO Result";
            }
        }
        action test : InterpretTest {
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = "Choose a pure state-backed interpreter for tests.";
            }
        }
        item testResult {
            in value;
            @FpNodePresentation {
                :>> label = "State Log Result";
            }
        }

        flow from program.value to production.program;
        flow from production.result to ioResult.value;
        flow from program.value to test.program;
        flow from test.result to testResult.value;
    }

    view diagram : FpActivityView {
        @FpViewPresentation {
            :>> name = "tagless final";
            :>> direction = "LR";
        }
        doc /*tagless final*/
        expose ProgramInterpretations;
        render fpActivityDiagram;
    }
}
