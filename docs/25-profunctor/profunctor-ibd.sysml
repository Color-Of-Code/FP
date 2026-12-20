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
        port in  x      : "A'" {
            @FpNodePresentation {
                :>> laneId = "applications";
                :>> laneLabel = "Run the adapted function";
                :>> laneOrder = "1";
                :>> laneMemberOrder = "0";
            }
            @FpNodePresentation {
                :>> tooltip = "x : A' — actual parameter, supplied on every call of the adapted function";
            }
        }
        port out result : "B'" {
            @FpNodePresentation {
                :>> laneId = "applications";
                :>> laneLabel = "Run the adapted function";
                :>> laneOrder = "1";
                :>> laneMemberOrder = "4";
            }
            @FpNodePresentation {
                :>> tooltip = "result : B' — what each call returns: g (h (f x))";
            }
        }

        part f : "A' ⟶ A — captured" {
            @FpNodePresentation {
                :>> role = "hof";
                :>> tooltip = "f : A' ⟶ A — pre-map (contravariant): adapts the new input to what h expects; fixed when dimap was applied";
                :>> laneId = "captured";
                :>> laneLabel = "Captured functions";
                :>> laneOrder = "0";
                :>> laneMemberOrder = "1";
            }
        }
        part h : "A ⟶ B — captured" {
            @FpNodePresentation {
                :>> role = "hof";
                :>> tooltip = "h : A ⟶ B — the original profunctor (here a plain function), left unchanged";
                :>> laneId = "captured";
                :>> laneLabel = "Captured functions";
                :>> laneOrder = "0";
                :>> laneMemberOrder = "2";
            }
        }
        part g : "B ⟶ B' — captured" {
            @FpNodePresentation {
                :>> role = "hof";
                :>> tooltip = "g : B ⟶ B' — post-map (covariant): adapts h's output to the new output type";
                :>> laneId = "captured";
                :>> laneLabel = "Captured functions";
                :>> laneOrder = "0";
                :>> laneMemberOrder = "3";
            }
        }

        part pre : "f x" {
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = "Pre-map: turn the new input A' into the A that h expects.";
                :>> laneId = "applications";
                :>> laneLabel = "Run the adapted function";
                :>> laneOrder = "1";
                :>> laneMemberOrder = "1";
            }
            port in  f : "A' ⟶ A";
            port in  a : "A'";
            port out _ : "A";
        }
        part run : "h a" {
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = "The original function, running on the adapted input.";
                :>> laneId = "applications";
                :>> laneLabel = "Run the adapted function";
                :>> laneOrder = "1";
                :>> laneMemberOrder = "2";
            }
            port in  h : "A ⟶ B";
            port in  a : "A";
            port out _ : "B";
        }
        part post : "g b" {
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = "Post-map: turn h's B into the new output type B'.";
                :>> laneId = "applications";
                :>> laneLabel = "Run the adapted function";
                :>> laneOrder = "1";
                :>> laneMemberOrder = "3";
            }
            port in  g : "B ⟶ B'";
            port in  b : "B";
            port out _ : "B'";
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
