package ComonadMotivation {
    private import FpDiagram::*;

    item def a;

    action def Pure {
        in  a : a;
        out ma {
            @FpNodePresentation {
                :>> typeLabel = "M a";
            }
        }
    }

    action def Bind {
        in  ma {
            @FpNodePresentation {
                :>> typeLabel = "M a";
            }
        }
        in  f {
            @FpNodePresentation {
                :>> typeLabel = "a -> M b";
            }
        }
        out mb {
            @FpNodePresentation {
                :>> typeLabel = "M b";
            }
        }
    }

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

    action def DualOperations {
        item a : a { out value : a; }
        action pure : Pure;
        item ma {
            inout value;
            @FpNodePresentation {
                :>> label = "M a";
            }
        }
        item mf {
            out value;
            @FpNodePresentation {
                :>> label = "a -> M b";
                :>> role = "hof";
            }
        }
        action 'bind' : Bind;
        item mb {
            in value;
            @FpNodePresentation {
                :>> label = "M b";
            }
        }

        item wa {
            out value;
            @FpNodePresentation {
                :>> label = "W a";
            }
        }
        action extract : Extract;
        item focused : a { in value : a; }
        item wf {
            out value;
            @FpNodePresentation {
                :>> label = "W a -> b";
                :>> role = "hof";
            }
        }
        action extend : Extend;
        item wb {
            in value;
            @FpNodePresentation {
                :>> label = "W b";
            }
        }

        flow from a.value to pure.a;
        flow from pure.ma to ma.value;
        flow from ma.value to 'bind'.ma;
        flow from mf.value to 'bind'.f;
        flow from 'bind'.mb to mb.value;
        flow from wa.value to extract.wa;
        flow from extract.a to focused.value;
        flow from wa.value to extend.wa;
        flow from wf.value to extend.f;
        flow from extend.wb to wb.value;
    }

    view diagram : FpActivityView {
        @FpViewPresentation {
            :>> name = "dual operations";
            :>> direction = "LR";
        }
        doc /*comonad motivation*/
        expose DualOperations;
        render fpActivityDiagram;
    }
}
