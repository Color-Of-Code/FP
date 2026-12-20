// SysML v2 — conceptual model of list mapping
// map :: (a ⟶ b) ⟶ List a ⟶ List b
//
// Reading guide:
//   • this is a conceptual model, not a required implementation algorithm
//   • f transforms each list element, and the result list keeps the original order and length

package MapSignature {
    private import FpDiagram::*;

    part def map {
        port f {
            in value;
            @FpNodePresentation {
                :>> typeLabel = "a ⟶ b";
                :>> tooltip = "f : a ⟶ b — plain function applied to every element";
            }
        }
        port xs {
            in value;
            @FpNodePresentation {
                :>> typeLabel = "List a";
                :>> tooltip = "xs : List a — the input list";
            }
        }
        port ys {
            out value;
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
            port _ {
                in value;
                @FpNodePresentation {
                    :>> typeLabel = "List a";
                    :>> label = "";
                }
            }
            port a_i {
                out value;
                @FpNodePresentation {
                    :>> typeLabel = "a";
                }
            }
            port shape {
                out value;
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
            port f {
                in value;
                @FpNodePresentation {
                    :>> typeLabel = "a ⟶ b";
                }
            }
            port a {
                in value;
                @FpNodePresentation {
                    :>> typeLabel = "a";
                }
            }
            port _ {
                out value;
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
            port b_i {
                in value;
                @FpNodePresentation {
                    :>> typeLabel = "b";
                }
            }
            port shape {
                in value;
                @FpNodePresentation {
                    :>> typeLabel = "shape";
                }
            }
            port _ {
                out value;
                @FpNodePresentation {
                    :>> typeLabel = "List b";
                    :>> label = "";
                }
            }
        }

        connection connect xs          to split._;
        connection connect f           to call.f;
        connection connect split.a_i to call.a { @FpEdgePresentation { :>> label = "each element"; } }
        connection connect split.shape to refill.shape { @FpEdgePresentation { :>> label = "shape"; } }
        connection connect call._ to refill.b_i { @FpEdgePresentation { :>> label = "results"; } }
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
