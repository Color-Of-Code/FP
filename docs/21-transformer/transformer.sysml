package TransformerStack {
    private import FpDiagram::*;

    part def Identity;

    part def AppStack {
        part reader {
            @FpNodePresentation {
                :>> typeLabel = "ReaderT r";
                :>> role = "type";
                :>> tooltip = "The outer layer provides the environment.";
            }
        }
        part except {
            @FpNodePresentation {
                :>> typeLabel = "ExceptT e";
                :>> role = "type";
                :>> tooltip = "The next layer adds typed failure.";
            }
        }
        part writer {
            @FpNodePresentation {
                :>> typeLabel = "WriterT w";
                :>> role = "type";
                :>> tooltip = "The inner effect accumulates a log.";
            }
        }
        part base : Identity {
            @FpNodePresentation {
                :>> role = "type";
                :>> tooltip = "The base monad supplies the final interpretation.";
            }
        }

        connection connect reader to except { @FpEdgePresentation { :>> label = "wraps"; } }
        connection connect except to writer { @FpEdgePresentation { :>> label = "wraps"; } }
        connection connect writer to base { @FpEdgePresentation { :>> label = "base"; } }
    }

    view diagram : FpIbdView {
        doc /*transformer stack*/
        expose AppStack;
        render fpIbdDiagram;
    }
}
