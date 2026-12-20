package ParserOverview {
    private import FpDiagram::*;

    action def RunParser {
        in  parser {
            @FpNodePresentation {
                :>> typeLabel = "Parser a";
            }
        }
        in  input  : String;
        out result {
            @FpNodePresentation {
                :>> typeLabel = "Maybe (a, String)";
            }
        }
    }

    action def ParserProcess {
        item input : String {
            @FpNodePresentation {
                :>> role = "value";
                :>> tooltip = "42 rest — the complete input supplied to the parser.";
            }
        }
        item parser {
            @FpNodePresentation {
                :>> label = "Parser Int";
                :>> role = "function";
                :>> tooltip = "A parser is a function from input text to either failure or a parsed value paired with the unconsumed suffix.";
            }
        }
        action runParser : RunParser {
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = "Run the parser against the input string.";
            }
        }
        item result {
            @FpNodePresentation {
                :>> label = "Maybe (Int, String)";
                :>> role = "type";
                :>> tooltip = "Just (42, \" rest\") — the parsed value and the text the parser did not consume.";
            }
        }

        flow from input to runParser : String;
        flow from parser to runParser : "Parser Int";
        flow from runParser to result : "Maybe (Int, String)";
    }

    view diagram : FpActivityView {
        @FpViewPresentation {
            :>> name = "Parser";
            :>> direction = "LR";
        }
        doc /*A Parser a consumes input and returns a value with the unconsumed suffix*/
        expose ParserProcess;
        render fpActivityDiagram;
    }
}
