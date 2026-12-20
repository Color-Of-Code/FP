// SysML v2 — profunctor IBD: the function that dimap returns (for plain functions)
// dimap :: (A' ⟶ A) ⟶ (B ⟶ B') ⟶ P A B ⟶ P A' B'      dimap f g h = g ∘ h ∘ f
//
// Reading guide:
//   • drawn for the archetypal profunctor, the function type P A B = A ⟶ B
//   • the «block» frame is the adapted function; its boundary ports are its call interface:
//     the new input x in, the new result out
//   • f, g and h are fixed (captured) when dimap builds the function — they live inside
//   • f runs BEFORE h (the contravariant side: it turns the new input A' into the A that
//     h expects) and g runs AFTER h (the covariant side: it turns h's B into B')
//   • h itself is untouched — dimap only wraps it on both ends

package ProfunctorSignature {
    private import FpDiagram::*;

    part def adapted {
        port in  x {
            @FpNodePresentation {
                :>> typeLabel = "A'";
                :>> laneId = "applications";
                :>> laneLabel = "Run the adapted function";
                :>> laneOrder = "1";
                :>> laneMemberOrder = "0";
            }
            @FpNodePresentation {
                :>> tooltip = "x : A' — actual parameter, supplied on every call of the adapted function";
            }
        }
        port out result {
            @FpNodePresentation {
                :>> typeLabel = "B'";
                :>> laneId = "applications";
                :>> laneLabel = "Run the adapted function";
                :>> laneOrder = "1";
                :>> laneMemberOrder = "4";
            }
            @FpNodePresentation {
                :>> tooltip = "result : B' — what each call returns: g (h (f x))";
            }
        }

        part f {
            @FpNodePresentation {
                :>> typeLabel = "A' ⟶ A — captured";
                :>> role = "hof";
                :>> tooltip = "f : A' ⟶ A — pre-map (contravariant): adapts the new input to what h expects; fixed when dimap was applied";
                :>> laneId = "captured";
                :>> laneLabel = "Captured functions";
                :>> laneOrder = "0";
                :>> laneMemberOrder = "1";
            }
        }
        part h {
            @FpNodePresentation {
                :>> typeLabel = "A ⟶ B — captured";
                :>> role = "hof";
                :>> tooltip = "h : A ⟶ B — the original profunctor (here a plain function), left unchanged";
                :>> laneId = "captured";
                :>> laneLabel = "Captured functions";
                :>> laneOrder = "0";
                :>> laneMemberOrder = "2";
            }
        }
        part g {
            @FpNodePresentation {
                :>> typeLabel = "B ⟶ B' — captured";
                :>> role = "hof";
                :>> tooltip = "g : B ⟶ B' — post-map (covariant): adapts h's output to the new output type";
                :>> laneId = "captured";
                :>> laneLabel = "Captured functions";
                :>> laneOrder = "0";
                :>> laneMemberOrder = "3";
            }
        }

        part pre {
            @FpNodePresentation {
                :>> typeLabel = "f x";
                :>> role = "function";
                :>> tooltip = "Pre-map: turn the new input A' into the A that h expects.";
                :>> laneId = "applications";
                :>> laneLabel = "Run the adapted function";
                :>> laneOrder = "1";
                :>> laneMemberOrder = "1";
            }
            port in  f {
                @FpNodePresentation {
                    :>> typeLabel = "A' ⟶ A";
                }
            }
            port in  a {
                @FpNodePresentation {
                    :>> typeLabel = "A'";
                }
            }
            port out _ {
                @FpNodePresentation {
                    :>> typeLabel = "A";
                    :>> label = "";
                }
            }
        }
        part run {
            @FpNodePresentation {
                :>> typeLabel = "h a";
                :>> role = "function";
                :>> tooltip = "The original function, running on the adapted input.";
                :>> laneId = "applications";
                :>> laneLabel = "Run the adapted function";
                :>> laneOrder = "1";
                :>> laneMemberOrder = "2";
            }
            port in  h {
                @FpNodePresentation {
                    :>> typeLabel = "A ⟶ B";
                }
            }
            port in  a {
                @FpNodePresentation {
                    :>> typeLabel = "A";
                }
            }
            port out _ {
                @FpNodePresentation {
                    :>> typeLabel = "B";
                    :>> label = "";
                }
            }
        }
        part post {
            @FpNodePresentation {
                :>> typeLabel = "g b";
                :>> role = "function";
                :>> tooltip = "Post-map: turn h's B into the new output type B'.";
                :>> laneId = "applications";
                :>> laneLabel = "Run the adapted function";
                :>> laneOrder = "1";
                :>> laneMemberOrder = "3";
            }
            port in  g {
                @FpNodePresentation {
                    :>> typeLabel = "B ⟶ B'";
                }
            }
            port in  b {
                @FpNodePresentation {
                    :>> typeLabel = "B";
                }
            }
            port out _ {
                @FpNodePresentation {
                    :>> typeLabel = "B'";
                    :>> label = "";
                }
            }
        }

        connection connect x       to pre.a : "new input";
        connection connect f       to pre.f : "contravariant";
        connection connect pre._   to run.a : "A (internal only)";
        connection connect h       to run.h : "unchanged";
        connection connect run._   to post.b : "B (internal only)";
        connection connect g       to post.g : "covariant";
        connection connect post._  to result;
    }

    view diagram : FpIbdView {
        @FpViewPresentation {
            :>> name = "dimap";
            :>> alignLaneColumns = "true";
        }
        doc /*dimap :: (A' ⟶ A) ⟶ (B ⟶ B') ⟶ P A B ⟶ P A' B' — inside dimap (for functions): f adapts the input, h runs, g adapts the output*/
        expose adapted;
        render fpIbdDiagram;
    }
}
