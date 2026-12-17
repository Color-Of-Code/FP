package CurryingPartialMap {
    private import FpDiagram::*;

    action def Curry {
        in function : "(Int, Int) ⟶ Int";
        out _ : "Int ⟶ (Int ⟶ Int)";
    }
    action def ApplyFirst {
        in function : "Int ⟶ (Int ⟶ Int)";
        in value : Int;
        out _ : "Int ⟶ Int";
    }
    action def Apply {
        in function : "Int ⟶ Int";
        in value : Int;
        out _ : Int;
    }
    action def Map {
        in function : "Int ⟶ Int";
        in values : "List Int";
        out _ : "List Int";
    }

    action def CurryingPartialMap {
        #FpNodePresentation { role = "hof"; tooltip = "The original function takes two arguments."; }
        item addPair : "addPair((a, b)) = a + b";
        #FpNodePresentation { role = "function"; tooltip = "Currying changes the call shape; no value is supplied yet."; }
        action curry : Curry;
        #FpNodePresentation { role = "hof"; tooltip = "This function can take any a and b."; }
        item curriedAdd : "a ↦ (b ↦ a + b)";
        #FpNodePresentation { role = "value"; }
        item five : "5";
        #FpNodePresentation { role = "function"; tooltip = "Applying the first argument returns a function for the second."; }
        action applyFirst : ApplyFirst;
        #FpNodePresentation { role = "hof"; tooltip = "The first argument is fixed at 5; b is still supplied on each call."; }
        item add5 : "b ↦ 5 + b";
        #FpNodePresentation { role = "value"; }
        item three : "3";
        #FpNodePresentation { role = "function"; tooltip = "Call add5 with 3."; }
        action apply : Apply;
        #FpNodePresentation { role = "value"; }
        item eight : "8";
        #FpNodePresentation { role = "value"; }
        item numbers : "[1, 2, 3]";
        #FpNodePresentation { role = "function"; tooltip = "map applies add5 to each list element."; }
        action map : Map;
        #FpNodePresentation { role = "value"; tooltip = "Each element is increased by 5; the list order is unchanged."; }
        item results : "[6, 7, 8]";

        flow from addPair to curry;
        flow from curry to curriedAdd;
        flow from curriedAdd to applyFirst;
        flow from five to applyFirst;
        flow from applyFirst to add5;
        flow from add5 to apply;
        flow from three to apply;
        flow from apply to eight;
        flow from add5 to map;
        flow from numbers to map;
        flow from map to results;
    }

    view diagram : FpActivityView {
        doc /*Currying addPair, fixing 5, and mapping add5*/
        expose CurryingPartialMap;
        render fpActivityDiagram;
    }
}
