package HigherOrderFunctionsMotivation {
    private import FpDiagram::*;

    action def MapSquare {
        in function : "Int ⟶ Int";
        in values : "List Int";
        out _ : "List Int";
    }
    action def FilterEven {
        in predicate : "Int ⟶ Bool";
        in values : "List Int";
        out _ : "List Int";
    }

    action def MapAndFilter {
        #FpNodePresentation { role = "value"; }
        item values : "[1, 2, 3, 4]";
        #FpNodePresentation { role = "hof"; tooltip = "Square transforms each input value."; }
        item square : "x ↦ x * x";
        #FpNodePresentation { role = "function"; tooltip = "map returns one transformed value per input."; }
        action map : MapSquare;
        #FpNodePresentation { role = "value"; }
        item squares : "[1, 4, 9, 16]";

        #FpNodePresentation { role = "hof"; tooltip = "even returns true only for even inputs."; }
        item even : "x ↦ x is even";
        #FpNodePresentation { role = "function"; tooltip = "filter keeps inputs for which the predicate is true."; }
        action filter : FilterEven;
        #FpNodePresentation { role = "value"; }
        item evens : "[2, 4]";

        flow from values to map;
        flow from square to map;
        flow from map to squares;
        flow from values to filter;
        flow from even to filter;
        flow from filter to evens;
    }

    view diagram : FpActivityView {
        doc /* map transforms each element while filter selects matching elements */
        expose MapAndFilter;
        render fpActivityDiagram;
    }
}
