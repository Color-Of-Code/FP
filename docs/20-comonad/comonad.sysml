package ComonadOperations {
    private import FpDiagram::*;

    item def a;

    action def Extract {
        in  wa {
            @FpNodePresentation {
                :>> typeLabel = "W a";
            }
        }
        out a : a;
    }

    action def Extend {
        in  wa {
            @FpNodePresentation {
                :>> typeLabel = "W a";
            }
        }
        in  f {
            @FpNodePresentation {
                :>> typeLabel = "W a -> b";
            }
        }
        out wb {
            @FpNodePresentation {
                :>> typeLabel = "W b";
            }
        }
    }

    action def ComonadProcess {
        item wa {
            out value;
            @FpNodePresentation {
                :>> label = "W a";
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
        item a : a { in value : a; }

        item f {
            out value;
            @FpNodePresentation {
                :>> label = "W a -> b";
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
        item wb {
            in value;
            @FpNodePresentation {
                :>> label = "W b";
            }
        }

        flow from wa.value to extract.wa;
        flow from extract.a to a.value;
        flow from wa.value to extend.wa;
        flow from f.value to extend.f;
        flow from extend.wb to wb.value;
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
