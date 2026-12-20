package ComonadOperations {
    private import FpDiagram::*;

    action def Extract {
        in  wa : "W a";
        out a : a;
    }

    action def Extend {
        in  wa : "W a";
        in  f  : "W a -> b";
        out wb : "W b";
    }

    action def ComonadProcess {
        item wa : "W a" {
            @FpNodePresentation {
                :>> role = "type";
                :>> tooltip = "A value together with its surrounding context.";
            }
        }
        action extract : Extract {
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = "extract observes the focused value.";
            }
        }
        item a : a;

        item f : "W a -> b" {
            @FpNodePresentation {
                :>> role = "hof";
                :>> tooltip = "A computation that can inspect the whole context.";
            }
        }
        action extend : Extend {
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = "extend applies f at each shifted focus, preserving the context shape.";
            }
        }
        item wb : "W b";

        flow from wa to extract;
        flow from extract to a;
        flow from wa to extend;
        flow from f to extend;
        flow from extend to wb;
    }

    view diagram : FpActivityView {
        @FpViewPresentation {
            :>> name = "comonad";
            :>> direction = "LR";
        }
        doc /*comonad*/
        expose ComonadProcess;
        render fpActivityDiagram;
    }
}
