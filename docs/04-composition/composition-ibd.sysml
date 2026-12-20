// SysML v2 — composition IBD: the function that compose returns
// (∘) :: (B ⟶ C) ⟶ (A ⟶ B) ⟶ (A ⟶ C)      h = g ∘ f,   h(x) = g(f(x))
//
// Reading guide:
//   • the «block» frame is the new function h; its boundary ports are its call interface:
//     the actual argument x in, the result c out
//   • f and g are fixed (captured) when compose builds h — they live inside, not on the
//     boundary, exactly like the captured 5 in add5
//   • the wire between f and g carries b: f's output type must equal g's input type —
//     that is the one rule composition enforces
//   • the intermediate B exists only inside the block; callers of h never see it

package CompositionSignature {
    private import FpDiagram::*;

    part def composed {
        port in  x {
            @FpNodePresentation {
                :>> typeLabel = "A";
                :>> laneId = "applications";
                :>> laneLabel = "Run the composition";
                :>> laneOrder = "1";
                :>> laneMemberOrder = "0";
            }
            @FpNodePresentation {
                :>> tooltip = "x : A — actual parameter, supplied on every call: h x";
            }
        }
        port out result {
            @FpNodePresentation {
                :>> typeLabel = "C";
                :>> laneId = "applications";
                :>> laneLabel = "Run the composition";
                :>> laneOrder = "1";
                :>> laneMemberOrder = "3";
            }
            @FpNodePresentation {
                :>> tooltip = "result : C — what each call returns: h x = g (f x)";
            }
        }

        part f {
            @FpNodePresentation {
                :>> typeLabel = "A ⟶ B — captured";
                :>> role = "hof";
                :>> tooltip = "f : A ⟶ B — fixed when h was built; runs first";
                :>> laneId = "captured";
                :>> laneLabel = "Captured functions";
                :>> laneOrder = "0";
                :>> laneMemberOrder = "1";
            }
        }
        part g {
            @FpNodePresentation {
                :>> typeLabel = "B ⟶ C — captured";
                :>> role = "hof";
                :>> tooltip = "g : B ⟶ C — fixed when h was built; runs second. Its input type must equal f's output type.";
                :>> laneId = "captured";
                :>> laneLabel = "Captured functions";
                :>> laneOrder = "0";
                :>> laneMemberOrder = "2";
            }
        }

        part apply_f {
            @FpNodePresentation {
                :>> typeLabel = "f(x)";
                :>> role = "function";
                :>> tooltip = "First application: f receives x and produces the intermediate value B.";
                :>> laneId = "applications";
                :>> laneLabel = "Run the composition";
                :>> laneOrder = "1";
                :>> laneMemberOrder = "1";
            }
            port in  f {
                @FpNodePresentation {
                    :>> typeLabel = "A ⟶ B";
                }
            }
            port in  x {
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
        part apply_g {
            @FpNodePresentation {
                :>> typeLabel = "g(f(x))";
                :>> role = "function";
                :>> tooltip = "Second application: g receives f(x) and produces the result C.";
                :>> laneId = "applications";
                :>> laneLabel = "Run the composition";
                :>> laneOrder = "1";
                :>> laneMemberOrder = "2";
            }
            port in  g {
                @FpNodePresentation {
                    :>> typeLabel = "B ⟶ C";
                }
            }
            port in  b {
                @FpNodePresentation {
                    :>> typeLabel = "B";
                }
            }
            port out _ {
                @FpNodePresentation {
                    :>> typeLabel = "C";
                    :>> label = "";
                }
            }
        }

        connection connect f       to apply_f.f;
        connection connect x       to apply_f.x : "argument";
        connection connect apply_f._ to apply_g.b : "B (internal only)";
        connection connect g       to apply_g.g;
        connection connect apply_g._ to result;
    }

    view diagram : FpIbdView {
        @FpViewPresentation {
            :>> name = "compose";
            :>> alignLaneColumns = "true";
        }
        doc /*(∘) :: (B ⟶ C) ⟶ (A ⟶ B) ⟶ (A ⟶ C) — pass f(x) directly to g*/
        expose composed;
        render fpIbdDiagram;
    }
}
