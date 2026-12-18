// SysML v2 — conceptual model of list mapping
// map :: (a ⟶ b) ⟶ List a ⟶ List b
//
// Reading guide:
//   • this is a conceptual model, not a required implementation algorithm
//   • f transforms each list element, and the result list keeps the original order and length

package MapSignature {
    private import FpDiagram::*;

    part def map {
        #FpNodePresentation { tooltip = "f : a ⟶ b — plain function applied to every element"; }
        port in  f  : "a ⟶ b";
        #FpNodePresentation { tooltip = "xs : List a — the input list"; }
        port in  xs : "List a";
        #FpNodePresentation { tooltip = "ys : List b — one mapped result for each input element"; }
        port out ys : "List b";

        #FpNodePresentation { role = "function"; tooltip = "Conceptually separate list elements from their order and length."; }
        part split : "items + shape" {
            port in  _     : "List a";
            port out a_i   : "a";
            port out shape : "shape";
        }
        #FpNodePresentation { role = "function"; tooltip = "Conceptually apply f to each element."; }
        part call : "f a_i" {
            port in  f : "a ⟶ b";
            port in  a : "a";
            port out _ : "b";
        }
        #FpNodePresentation { role = "function"; tooltip = "Collect mapped values in their original order."; }
        part refill : "List b" {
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

    #FpViewPresentation { name = "map"; }
    view diagram : FpIbdView {
        doc /*map :: (a ⟶ b) ⟶ List a ⟶ List b — conceptual model: f transforms each element while list order and length are preserved*/
        expose map;
        render fpIbdDiagram;
    }
}
