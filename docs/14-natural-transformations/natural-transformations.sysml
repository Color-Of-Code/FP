package NaturalTransformations {
    private import FpDiagram::*;

    action def MapF {
        in function {
            @FpNodePresentation {
                :>> typeLabel = "a ⟶ b";
            }
        }
        in value {
            @FpNodePresentation {
                :>> typeLabel = "F a";
            }
        }
        out _ {
            @FpNodePresentation {
                :>> typeLabel = "F b";
                :>> label = "";
            }
        }
    }
    action def AlphaB {
        in value {
            @FpNodePresentation {
                :>> typeLabel = "F b";
            }
        }
        out _ {
            @FpNodePresentation {
                :>> typeLabel = "G b";
                :>> label = "";
            }
        }
    }
    action def AlphaA {
        in value {
            @FpNodePresentation {
                :>> typeLabel = "F a";
            }
        }
        out _ {
            @FpNodePresentation {
                :>> typeLabel = "G a";
                :>> label = "";
            }
        }
    }
    action def MapG {
        in function {
            @FpNodePresentation {
                :>> typeLabel = "a ⟶ b";
            }
        }
        in value {
            @FpNodePresentation {
                :>> typeLabel = "G a";
            }
        }
        out _ {
            @FpNodePresentation {
                :>> typeLabel = "G b";
                :>> label = "";
            }
        }
    }
    action def NaturalitySquare {
        item fa {
            @FpNodePresentation {
                :>> label = "F a";
                :>> role = "value";
            }
        }
        item f {
            @FpNodePresentation {
                :>> label = "f :: a ⟶ b";
                :>> role = "hof";
                :>> tooltip = "The same ordinary function is used on both routes.";
            }
        }
        action fmapF : MapF;
        action alphaB : AlphaB;
        action alphaA : AlphaA;
        action fmapG : MapG;
        item equals {
            @FpNodePresentation {
                :>> label = "=";
                :>> role = "function";
                :>> tooltip = "Both routes produce the same G b.";
            }
        }

        flow from fa to fmapF;
        flow from f to fmapF;
        flow from fmapF to alphaB;
        flow from fa to alphaA;
        flow from alphaA to fmapG;
        flow from f to fmapG;
        flow from alphaB to equals;
        flow from fmapG to equals;
    }

    view diagram : FpActivityView {
        doc /* The naturality square: both routes produce the same G b */
        expose NaturalitySquare;
        render fpActivityDiagram;
    }
}
