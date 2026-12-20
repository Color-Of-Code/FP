// SysML v2 — conceptual model of list mapping
// map :: (a ⟶ b) ⟶ List a ⟶ List b
//
// Reading guide:
//   • this is a conceptual model, not a required implementation algorithm
//   • f transforms each list element, and the result list keeps the original order and length

package MapSignature {
    private import FpDiagram::*;

    part def map {
        port in  f {
            @FpNodePresentation {
                :>> typeLabel = "a ⟶ b";
                :>> tooltip = "f : a ⟶ b — plain function applied to every element";
            }
        }
        port in  xs {
            @FpNodePresentation {
                :>> typeLabel = "List a";
                :>> tooltip = "xs : List a — the input list";
            }
        }
        port out ys {
            @FpNodePresentation {
                :>> typeLabel = "List b";
                :>> tooltip = "ys : List b — one mapped result for each input element";
            }
        }

        part split {
            @FpNodePresentation {
                :>> typeLabel = "items + shape";
                :>> role = "function";
                :>> tooltip = "Conceptually separate list elements from their order and length.";
            }
            port in  _ {
                @FpNodePresentation {
                    :>> typeLabel = "List a";
                    :>> label = "";
                }
            }
            port out a_i {
                @FpNodePresentation {
                    :>> typeLabel = "a";
                }
            }
            port out shape {
                @FpNodePresentation {
                    :>> typeLabel = "shape";
                }
            }
        }
        part call {
            @FpNodePresentation {
                :>> typeLabel = "f a_i";
                :>> role = "function";
                :>> tooltip = "Conceptually apply f to each element.";
            }
            port in  f {
                @FpNodePresentation {
                    :>> typeLabel = "a ⟶ b";
                }
            }
            port in  a {
                @FpNodePresentation {
                    :>> typeLabel = "a";
                }
            }
            port out _ {
                @FpNodePresentation {
                    :>> typeLabel = "b";
                    :>> label = "";
                }
            }
        }
        part refill {
            @FpNodePresentation {
                :>> typeLabel = "List b";
                :>> role = "function";
                :>> tooltip = "Collect mapped values in their original order.";
            }
            port in  b_i {
                @FpNodePresentation {
                    :>> typeLabel = "b";
                }
            }
            port in  shape {
                @FpNodePresentation {
                    :>> typeLabel = "shape";
                }
            }
            port out _ {
                @FpNodePresentation {
                    :>> typeLabel = "List b";
                    :>> label = "";
                }
            }
        }

        connection connect xs          to split._;
        connection connect f           to call.f;
        connection connect split.a_i   to call.a : "each element";
        connection connect split.shape to refill.shape : "shape";
        connection connect call._      to refill.b_i : "results";
        connection connect refill._    to ys;
    }

    view diagram : FpIbdView {
        @FpViewPresentation {
            :>> name = "map";
        }
        doc /*map :: (a ⟶ b) ⟶ List a ⟶ List b — conceptual model: f transforms each element while list order and length are preserved*/
        expose map;
        render fpIbdDiagram;
    }
}
