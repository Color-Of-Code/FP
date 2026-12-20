// SysML v2 — conceptual model of list mapping
// map :: (a ⟶ b) ⟶ List a ⟶ List b
//
// Reading guide:
//   • this is a conceptual model, not a required implementation algorithm
//   • f transforms each list element, and the result list keeps the original order and length

package MapSignature {
    private import FpDiagram::*;

    part def map {
        port in  f  : "a ⟶ b" {
            @FpNodePresentation {
                :>> tooltip = "f : a ⟶ b — plain function applied to every element";
            }
        }
        port in  xs : "List a" {
            @FpNodePresentation {
                :>> tooltip = "xs : List a — the input list";
            }
        }
        port out ys : "List b" {
            @FpNodePresentation {
                :>> tooltip = "ys : List b — one mapped result for each input element";
            }
        }

        part split : "items + shape" {
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = "Conceptually separate list elements from their order and length.";
            }
            port in  _     : "List a";
            port out a_i   : "a";
            port out shape : "shape";
        }
        part call : "f a_i" {
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = "Conceptually apply f to each element.";
            }
            port in  f : "a ⟶ b";
            port in  a : "a";
            port out _ : "b";
        }
        part refill : "List b" {
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = "Collect mapped values in their original order.";
            }
            port in  b_i   : "b";
            port in  shape : "shape";
            port out _     : "List b";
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
