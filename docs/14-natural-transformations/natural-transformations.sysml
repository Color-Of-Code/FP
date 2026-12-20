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
            out value;
            @FpNodePresentation {
                :>> label = "F a";
                :>> role = "value";
            }
        }
        item f {
            out value;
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
            in value;
            @FpNodePresentation {
                :>> label = "=";
                :>> role = "function";
                :>> tooltip = "Both routes produce the same G b.";
            }
        }

        flow from fa.value to fmapF.function;
        flow from f.value to fmapF.value;
        flow from fmapF._ to alphaB.value;
        flow from fa.value to alphaA.value;
        flow from alphaA._ to fmapG.function;
        flow from f.value to fmapG.value;
        flow from alphaB._ to equals.value;
        flow from fmapG._ to equals.value;
    }

    view diagram : FpActivityView {
        doc /* The naturality square: both routes produce the same G b */
        expose NaturalitySquare;
        render fpActivityDiagram;
    }
}
