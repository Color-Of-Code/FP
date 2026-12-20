package ComonadMotivation {
    private import FpDiagram::*;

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
        item a : a;
        action pure : Pure;
        item ma {
            @FpNodePresentation {
                :>> label = "M a";
            }
        }
        item mf {
            @FpNodePresentation {
                :>> label = "a -> M b";
                :>> role = "hof";
            }
        }
        action 'bind' : Bind;
        item mb {
            @FpNodePresentation {
                :>> label = "M b";
            }
        }

        item wa {
            @FpNodePresentation {
                :>> label = "W a";
            }
        }
        action extract : Extract;
        item focused : a;
        item wf {
            @FpNodePresentation {
                :>> label = "W a -> b";
                :>> role = "hof";
            }
        }
        action extend : Extend;
        item wb {
            @FpNodePresentation {
                :>> label = "W b";
            }
        }

        flow from a to pure;
        flow from pure to ma;
        flow from ma to 'bind';
        flow from mf to 'bind';
        flow from 'bind' to mb;
        flow from wa to extract;
        flow from extract to focused;
        flow from wa to extend;
        flow from wf to extend;
        flow from extend to wb;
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
