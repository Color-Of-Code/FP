package SemigroupMonoid {
    private import FpDiagram::*;

    item def a;

    action def Combine {
        in left : a;
        in right : a;
        out _ : a {
            @FpNodePresentation {
                :>> label = "";
            }
        }
    }
    action def Laws {
        item x : a { out value : a; }
        item y : a { out value : a; }
        item z : a { out value : a; }
        item empty {
            out value;
            @FpNodePresentation {
                :>> label = "mempty";
            }
        }
        action xy : Combine;
        action leftAssoc : Combine;
        action yz : Combine;
        action rightAssoc : Combine;
        action leftIdentity : Combine;
        item assocEquals {
            in value;
            @FpNodePresentation {
                :>> label = "=";
                :>> role = "function";
                :>> tooltip = "Both associations produce the same result.";
            }
        }
        item identityEquals {
            in value;
            @FpNodePresentation {
                :>> label = "=";
                :>> role = "function";
                :>> tooltip = "Combining with mempty leaves x unchanged.";
            }
        }

        flow from x.value to xy.left;
        flow from y.value to xy.right;
        flow from xy._ to leftAssoc.left;
        flow from z.value to leftAssoc.right;
        flow from y.value to yz.left;
        flow from z.value to yz.right;
        flow from x.value to rightAssoc.left;
        flow from yz._ to rightAssoc.right;
        flow from leftAssoc._ to assocEquals.value;
        flow from rightAssoc._ to assocEquals.value;
        flow from empty.value to leftIdentity.left;
        flow from x.value to leftIdentity.right;
        flow from leftIdentity._ to identityEquals.value;
        flow from x.value to identityEquals.value;
    }

    view diagram : FpActivityView {
        doc /* Semigroup associativity and monoid identity laws */
        expose Laws;
        render fpActivityDiagram;
    }
}
